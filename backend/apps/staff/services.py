from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.audit import services as audit
from apps.common.exceptions import DomainError
from apps.common.utils import normalize_phone
from apps.events.models import EventStaff
from apps.messaging.providers import send_sms
from apps.packages.services import ensure_can_add_staff

STAFF_ROLES = (Role.GATE_STAFF, Role.EVENT_MANAGER)


@transaction.atomic
def add_staff(by, event, full_name, phone, role, gate=None):
    if role not in STAFF_ROLES:
        raise DomainError("invalid_role", "Role must be gate_staff or event_manager.")
    if gate is not None and gate.event_id != event.id:
        raise DomainError("invalid_gate", "This gate belongs to another event.")
    phone = normalize_phone(phone)
    if User.objects.filter(phone=phone).exists():
        raise DomainError("phone_in_use", "This phone number is already registered.")
    ensure_can_add_staff(event)
    user = User.objects.create_user(phone=phone, full_name=full_name, role=role, organization=by.organization)
    assignment = EventStaff.objects.create(event=event, user=user, gate=gate)
    audit.log(by, "staff.added", f"Added {full_name} as {role} for {event.title}", target=user,
              organization=by.organization)
    send_sms(phone, f"You were added as {role.replace('_', ' ')} for {event.title}. "
                    f"Open Leula Event and log in with this number.")
    return assignment


@transaction.atomic
def update_staff(by, assignment, full_name=None, phone=None, role=None, gate=None, gate_given=False):
    user = assignment.user
    if full_name:
        user.full_name = full_name
    if phone:
        phone = normalize_phone(phone)
        if User.objects.filter(phone=phone).exclude(pk=user.pk).exists():
            raise DomainError("phone_in_use", "This phone number is already registered.")
        user.phone = phone
    if role:
        if role not in STAFF_ROLES:
            raise DomainError("invalid_role", "Role must be gate_staff or event_manager.")
        user.role = role
    user.save()
    if gate_given:
        if gate is not None and gate.event_id != assignment.event_id:
            raise DomainError("invalid_gate", "This gate belongs to another event.")
        assignment.gate = gate
        assignment.save(update_fields=["gate", "updated_at"])
    audit.log(by, "staff.updated", f"Updated staff {user.full_name}", target=user, organization=by.organization)


def set_active(by, assignment, active):
    user = assignment.user
    user.is_active = active
    user.save(update_fields=["is_active", "updated_at"])
    audit.log(by, "staff.enabled" if active else "staff.disabled",
              f"{'Enabled' if active else 'Disabled'} staff {user.full_name}", target=user,
              organization=by.organization)


@transaction.atomic
def delete_staff(by, assignment):
    """Soft delete: past check-ins keep the staff member's name."""
    user = assignment.user
    user.is_active = False
    user.deleted_at = timezone.now()
    user.save(update_fields=["is_active", "deleted_at", "updated_at"])
    EventStaff.objects.filter(user=user).delete()
    audit.log(by, "staff.deleted", f"Deleted staff {user.full_name}", target=user, organization=by.organization)
