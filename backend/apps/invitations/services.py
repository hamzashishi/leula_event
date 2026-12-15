import secrets
from io import BytesIO

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.audit import services as audit
from apps.common.exceptions import DomainError
from apps.events.models import Event
from apps.packages.services import ensure_can_generate_invitations

from .models import Invitation, InvitationStatus, SequenceCounter


def next_number(year):
    """EVT-<year>-<six digits>, never reused (locked counter + unique constraint)."""
    with transaction.atomic():
        counter, _ = SequenceCounter.objects.select_for_update().get_or_create(key=f"invitation-{year}")
        counter.value += 1
        counter.save(update_fields=["value"])
        return f"EVT-{year}-{counter.value:06d}"


def generate_for_event(event, by):
    """Create one invitation per guest that does not have one yet."""
    with transaction.atomic():
        event = Event.objects.select_for_update().get(pk=event.pk)  # serialises limit checks
        guests = list(event.guests.filter(invitation__isnull=True))
        if not guests:
            return []
        ensure_can_generate_invitations(event, len(guests))
        created = [Invitation.objects.create(guest=g, event=event, number=random_number(),
                                             token=secrets.token_urlsafe(24)) for g in guests]
        audit.log(by, "invitations.generated", f"Generated {len(created)} invitations for {event.title}",
                  target=event, organization=event.organization, count=len(created))
        return created


def cancel(invitation, by):
    if invitation.checked_in_at:
        raise DomainError("checked_in", "This invitation was already used and cannot be cancelled.")
    invitation.status = InvitationStatus.CANCELLED
    invitation.save(update_fields=["status", "updated_at"])
    audit.log(by, "invitation.cancelled", f"Cancelled {invitation.number}", target=invitation,
              organization=invitation.event.organization)


def verify_url(invitation):
    return f"{settings.PUBLIC_BASE_URL.rstrip('/')}/v/{invitation.token}"


def qr_png(invitation):
    import qrcode
    img = qrcode.make(verify_url(invitation), box_size=10, border=4,
                      error_correction=qrcode.constants.ERROR_CORRECT_M)
    buf = BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


SEND_CHANNELS = {"whatsapp", "sms", "other"}


def mark_sent(invitation, by, channel):
    if channel not in SEND_CHANNELS:
        raise DomainError("bad_channel", "Channel must be whatsapp, sms or other.")
    invitation.sent_at = timezone.now()
    invitation.sent_via = channel
    invitation.save(update_fields=["sent_at", "sent_via", "updated_at"])
    return invitation


def unmark_sent(invitation, by):
    invitation.sent_at = None
    invitation.sent_via = ""
    invitation.save(update_fields=["sent_at", "sent_via", "updated_at"])
    return invitation


def random_number():
    """Random, unused invitation number, e.g. GRBXHKN3."""
    alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
    while True:
        number = "".join(secrets.choice(alphabet) for _ in range(8))
        if not Invitation.objects.filter(number=number).exists():
            return number
