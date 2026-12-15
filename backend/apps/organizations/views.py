from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit import services as audit
from apps.common.permissions import IsSuperAdmin

from .models import Organization, OrgStatus
from .serializers import OrganizationSerializer


class OrganizationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                          mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Platform owner only: review, activate and suspend customer organisations."""

    queryset = Organization.objects.all()
    serializer_class = OrganizationSerializer
    permission_classes = [IsSuperAdmin]
    filterset_fields = ["status"]
    search_fields = ["name", "email", "phone"]

    def _set_status(self, request, status_value):
        org = self.get_object()
        org.status = status_value
        org.save(update_fields=["status", "updated_at"])
        audit.log(request.user, f"organization.{status_value}", f"{org.name} set to {status_value}",
                  target=org, organization=org)
        return Response(self.get_serializer(org).data)

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        return self._set_status(request, OrgStatus.ACTIVE)

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        return self._set_status(request, OrgStatus.SUSPENDED)
