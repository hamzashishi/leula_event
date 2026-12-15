from django.db.models import Count
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit import services as audit
from apps.common.exceptions import DomainError
from apps.common.permissions import IsOrgAdmin, IsOrgAdminOrManager, IsSuperAdmin
from apps.organizations.models import OrgStatus
from apps.packages.models import Package
from apps.packages.services import assign_package

from .models import Event, EventStatus, Gate
from .selectors import visible_events
from .serializers import AssignPackageSerializer, EventSerializer, GateSerializer


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    filterset_fields = ["status", "category"]
    search_fields = ["title", "host_name", "venue"]
    ordering_fields = ["date", "created_at"]

    def get_queryset(self):
            return (visible_events(self.request.user).annotate(guest_count=Count("guests", distinct=True))
            .order_by("-date", "-id"))

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsSuperAdmin | IsOrgAdminOrManager)()]
        if self.action == "package":
            return [IsSuperAdmin()]
        return [IsOrgAdmin()]

    def perform_create(self, serializer):
        org = self.request.user.organization
        if org.status != OrgStatus.ACTIVE:
            raise DomainError("org_inactive", "Your account is waiting for approval by the platform owner.", 403)
        event = serializer.save(organization=org, created_by=self.request.user)
        audit.log(self.request.user, "event.created", f"Created event {event.title}", target=event, organization=org)

    def perform_destroy(self, event):
        if event.invitations.exists():
            raise DomainError("has_invitations", "This event has invitations. Cancel it instead of deleting it.")
        audit.log(self.request.user, "event.deleted", f"Deleted event {event.title}", organization=event.organization)
        event.delete()

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        src = self.get_object()
        copy = Event.objects.get(pk=src.pk)
        copy.pk = None
        copy._state.adding = True
        copy.title = f"{src.title} (copy)"
        copy.status = EventStatus.DRAFT
        copy.created_by = request.user
        copy.save()
        return Response(EventSerializer(copy).data, status=201)

    @action(detail=True, methods=["put"], url_path="package")
    def package(self, request, pk=None):
        """Platform owner only: assign one of the four packages to this event."""
        event = self.get_object()
        s = AssignPackageSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        pkg = Package.objects.filter(pk=s.validated_data["package"], is_active=True).first()
        if not pkg:
            raise DomainError("invalid_package", "Package not found.", 404)
        assign_package(event, pkg, s.validated_data["valid_until"], request.user)
        return Response(EventSerializer(self.get_queryset().get(pk=event.pk)).data)


class GateViewSet(viewsets.ModelViewSet):
    serializer_class = GateSerializer
    permission_classes = [IsOrgAdmin]
    filterset_fields = ["event"]

    def get_queryset(self):
        return Gate.objects.filter(event__in=visible_events(self.request.user))
