from apps.accounts.models import Role

from .models import Event


def visible_events(user):
    """The single place that decides which events a user may touch."""
    qs = Event.objects.all()
    if user.role == Role.SUPER_ADMIN:
        return qs
    if user.organization_id is None:
        return qs.none()
    qs = qs.filter(organization_id=user.organization_id)
    if user.role in (Role.EVENT_MANAGER, Role.GATE_STAFF):
        qs = qs.filter(staff_assignments__user=user, staff_assignments__user__is_active=True).distinct()
    return qs
