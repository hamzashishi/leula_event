import hashlib

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role
from apps.common.exceptions import DomainError
from apps.events.models import Event, EventStaff
from apps.invitations.models import Invitation, InvitationStatus
from apps.packages.services import require_active_package

from .models import CheckIn, CheckInAttempt, CheckInMethod, CheckInResult

MESSAGES = {
    CheckInResult.VALID: "Valid invitation. Allow entry.",
    CheckInResult.ALREADY: "Already checked in. Do not allow entry again.",
    CheckInResult.INVALID: "Invalid invitation. This code or number does not exist.",
    CheckInResult.CANCELLED: "Cancelled invitation. Do not allow entry.",
    CheckInResult.WRONG_EVENT: "Wrong event. This invitation belongs to another event.",
}


def _event_for(user, event_id):
    """Gate staff and managers only reach events they are assigned to; organisers only their own."""
    event = Event.objects.filter(pk=event_id).first()
    allowed = False
    if event and user.is_active and user.deleted_at is None:
        if user.role == Role.SUPER_ADMIN:
            allowed = True
        elif user.role == Role.ORG_ADMIN:
            allowed = event.organization_id == user.organization_id
        elif user.role in (Role.GATE_STAFF, Role.EVENT_MANAGER):
            allowed = (event.organization_id == user.organization_id
                       and EventStaff.objects.filter(event=event, user=user).exists())
    if not allowed:
        raise DomainError("forbidden", "You are not assigned to this event.", 403)
    return event


def _find(value, method):
    value = (value or "").strip()
    if method == CheckInMethod.QR:
        token = value.rstrip("/").split("/")[-1]
        return Invitation.objects.select_related("guest").filter(token=token).first()
    return Invitation.objects.select_related("guest").filter(number=value.upper()).first()


def _payload(result, invitation=None, first=None):
    data = {"result": result.value, "message": MESSAGES[result]}
    if invitation is not None and result in (CheckInResult.VALID, CheckInResult.ALREADY, CheckInResult.CANCELLED):
        data.update(guest_name=invitation.guest.full_name, category=invitation.guest.category,
                    invitation_number=invitation.number)
    if first is not None:
        data.update(checked_in_at=first.checked_in_at, gate=first.gate.name if first.gate else None)
    return data


def verify(user, event_id, value, method, gate_id=None, offline=False, device_time=None, client_id=None):
    event = _event_for(user, event_id)
    if client_id:  # a retried offline upload returns the stored answer instead of scanning twice
        done = CheckInAttempt.objects.filter(staff=user, client_id=client_id).select_related("invitation__guest").first()
        if done:
            return _payload(CheckInResult(done.result), done.invitation)
    gate = None
    if gate_id:
        gate = event.gates.filter(pk=gate_id).first()
        if not gate:
            raise DomainError("invalid_gate", "This gate does not belong to the event.")
    if event.status == "cancelled":
        raise DomainError("event_cancelled", "This event was cancelled.", 403)
    require_active_package(event)

    invitation = _find(value, method)
    first = None
    if invitation is None:
        result = CheckInResult.INVALID
    elif invitation.event_id != event.id:
        result, invitation = CheckInResult.WRONG_EVENT, None   # never reveal another event's guest
    elif invitation.status == InvitationStatus.CANCELLED:
        result = CheckInResult.CANCELLED
    else:
        now = timezone.now()
        with transaction.atomic():
            # Atomic conditional update: only ONE concurrent request can change NULL into a time.
            updated = Invitation.objects.filter(pk=invitation.pk, status=InvitationStatus.ACTIVE,
                                                checked_in_at__isnull=True).update(checked_in_at=now)
            if updated == 1:
                CheckIn.objects.create(invitation=invitation, event=event, gate=gate, staff=user,
                                       checked_in_at=now, method=method, offline=offline, device_time=device_time)
                result = CheckInResult.VALID
            else:
                invitation.refresh_from_db()
                result = (CheckInResult.CANCELLED if invitation.status == InvitationStatus.CANCELLED
                          else CheckInResult.ALREADY)
        if result == CheckInResult.ALREADY:
            first = CheckIn.objects.select_related("gate").filter(invitation=invitation).first()

    CheckInAttempt.objects.create(event=event, invitation=invitation, gate=gate, staff=user,
                                  raw_value=(value or "")[:255], method=method, result=result.value,
                                  offline=offline, client_id=client_id, device_time=device_time)
    return _payload(result, invitation, first)


def sync_offline(user, items):
    """Process offline scans oldest first. The server stays the only authority."""
    ordered = sorted(items, key=lambda i: i.get("device_time") or timezone.now())
    out = []
    for item in ordered:
        try:
            res = verify(user, item["event"], item["value"], item["method"], gate_id=item.get("gate"),
                         offline=True, device_time=item.get("device_time"), client_id=item.get("client_id"))
        except DomainError as exc:
            res = {"result": "error", "message": exc.message}
        res["client_id"] = item.get("client_id")
        out.append(res)
    return out


def manifest(user, event_id):
    """Guest list for offline checking on a gate phone.

    Secret QR tokens are never sent: only their SHA-256 hash, so a lost phone cannot reveal working codes.
    Invitation numbers are printed on the cards anyway, so they are sent as they are.
    """
    event = _event_for(user, event_id)
    require_active_package(event)
    items = [{
        "h": hashlib.sha256(inv.token.encode()).hexdigest(), "n": inv.number, "g": inv.guest.full_name,
        "c": inv.guest.category, "s": inv.status, "ci": inv.checked_in_at,
    } for inv in Invitation.objects.filter(event=event).select_related("guest")]
    return {"generated_at": timezone.now(), "items": items}
