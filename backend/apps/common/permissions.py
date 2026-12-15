from rest_framework.permissions import BasePermission

from apps.accounts.models import Role


class HasRole(BasePermission):
    roles = ()

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.is_active and u.role in self.roles)


class IsSuperAdmin(HasRole):
    roles = (Role.SUPER_ADMIN,)


class IsOrgAdmin(HasRole):
    roles = (Role.ORG_ADMIN,)


class IsOrgAdminOrManager(HasRole):
    roles = (Role.ORG_ADMIN, Role.EVENT_MANAGER)


class CanScan(HasRole):
    roles = (Role.GATE_STAFF, Role.ORG_ADMIN, Role.EVENT_MANAGER)


class IsGateStaff(HasRole):
    roles = (Role.GATE_STAFF,)


class OrganizationNotSuspended(BasePermission):
    """Users of a suspended organisation are blocked everywhere."""

    message = "This account is suspended. Contact the platform owner."

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated) or u.organization_id is None:
            return True
        return u.organization.status != "suspended"
