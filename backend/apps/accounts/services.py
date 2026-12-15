import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from apps.common.exceptions import DomainError
from apps.common.utils import normalize_phone
from apps.messaging.providers import send_sms

from .models import LoginCode, User


def _hash(code):
    return hmac.new(settings.SECRET_KEY.encode(), code.encode(), hashlib.sha256).hexdigest()


def _active_users():
    return User.objects.filter(is_active=True, deleted_at__isnull=True)


def authenticate_password(identifier, password):
    identifier = (identifier or "").strip()
    qs = _active_users()
    user = qs.filter(email=identifier.lower()).first() if "@" in identifier \
        else qs.filter(phone=normalize_phone(identifier)).first()
    if not user or not user.has_usable_password() or not user.check_password(password):
        raise DomainError("invalid_credentials", "Wrong email, phone or password.", 401)
    return user


def request_login_code(phone):
    """Always returns silently so the API never reveals which numbers are registered."""
    user = _active_users().filter(phone=normalize_phone(phone)).first()
    if not user:
        return
    window = timezone.now() - timedelta(hours=1)
    if user.login_codes.filter(created_at__gte=window).count() >= settings.LOGIN_CODE_MAX_PER_HOUR:
        return
    user.login_codes.filter(used_at__isnull=True).update(used_at=timezone.now())
    length = settings.LOGIN_CODE_LENGTH
    code = f"{secrets.randbelow(10 ** length):0{length}d}"
    LoginCode.objects.create(
        user=user, code_hash=_hash(code),
        expires_at=timezone.now() + timedelta(minutes=settings.LOGIN_CODE_TTL_MINUTES),
    )
    send_sms(user.phone, f"Your Leula Event code is {code}. It expires in "
                         f"{settings.LOGIN_CODE_TTL_MINUTES} minutes.")


def verify_login_code(phone, code):
    user = _active_users().filter(phone=normalize_phone(phone)).first()
    ok = False
    if user:
        with transaction.atomic():
            lc = (LoginCode.objects.select_for_update()
                  .filter(user=user, used_at__isnull=True, expires_at__gt=timezone.now()).first())
            if lc and lc.attempts < settings.LOGIN_CODE_MAX_ATTEMPTS:
                lc.attempts += 1
                if hmac.compare_digest(lc.code_hash, _hash(str(code or ""))):
                    lc.used_at = timezone.now()
                    ok = True
                lc.save()
    if not ok:
        raise DomainError("invalid_code", "The code is wrong or has expired.", 401)
    return user


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}
