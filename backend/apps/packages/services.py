from django.utils import timezone

from apps.audit import services as audit
from apps.common.exceptions import DomainError, PackageLimitError

from .models import AssignmentStatus, EventPackage


def get_active_assignment(event):
    return (EventPackage.objects.select_related("package")
            .filter(event=event, status=AssignmentStatus.ACTIVE, valid_until__gte=timezone.localdate(),
                    package__is_active=True).first())


def require_active_package(event):
    assignment = get_active_assignment(event)
    if not assignment:
        raise DomainError("no_active_package",
                          "This event has no active package. Contact the platform owner.", 403)
    return assignment.package


def ensure_can_add_guests(event, adding=1):
    package = require_active_package(event)
    if event.guests.count() + adding > package.max_guests:
        raise PackageLimitError(f"Guest limit reached ({package.max_guests}) for the {package.name} package.")


def ensure_can_generate_invitations(event, adding):
    package = require_active_package(event)
    if event.invitations.count() + adding > package.max_invitations:
        raise PackageLimitError(f"Invitation limit reached ({package.max_invitations}) for the {package.name} package.")


def ensure_can_add_staff(event):
    package = require_active_package(event)
    current = event.staff_assignments.filter(user__is_active=True, user__deleted_at__isnull=True).count()
    if current + 1 > package.max_staff:
        raise PackageLimitError(f"Staff limit reached ({package.max_staff}) for the {package.name} package.")


def assign_package(event, package, valid_until, assigned_by):
    """Only the platform owner calls this (enforced in the view)."""
    if event.guests.count() > package.max_guests:
        raise DomainError("package_too_small",
                          f"The event already has more guests than the {package.name} package allows.")
    assignment, _ = EventPackage.objects.update_or_create(
        event=event,
        defaults={"package": package, "valid_until": valid_until,
                  "status": AssignmentStatus.ACTIVE, "assigned_by": assigned_by},
    )
    audit.log(assigned_by, "package.assigned",
              f"Assigned {package.name} to {event.title} until {valid_until}",
              target=event, organization=event.organization, package=package.code)
    return assignment
