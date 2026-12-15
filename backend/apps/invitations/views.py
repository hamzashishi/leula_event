import django_filters
from django.http import HttpResponse
from rest_framework import mixins, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from apps.common.exceptions import DomainError
from apps.common.permissions import IsOrgAdminOrManager
from apps.events.selectors import visible_events

from . import services
from .models import Invitation
from .serializers import InvitationSerializer


class InvitationFilter(django_filters.FilterSet):
    sent = django_filters.BooleanFilter(method="filter_sent")

    class Meta:
        model = Invitation
        fields = ["event", "status"]

    def filter_sent(self, queryset, name, value):
        return queryset.filter(sent_at__isnull=not value)


class InvitationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = InvitationSerializer
    permission_classes = [IsOrgAdminOrManager]
    filterset_class = InvitationFilter
    search_fields = ["number", "guest__full_name", "guest__phone"]

    def get_queryset(self):
        return Invitation.objects.filter(event__in=visible_events(self.request.user)).select_related("guest", "event")

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        inv = self.get_object()
        services.cancel(inv, request.user)
        return Response(self.get_serializer(inv).data)

    @action(detail=True, methods=["post"], url_path="mark-sent")
    def mark_sent(self, request, pk=None):
        inv = services.mark_sent(self.get_object(), request.user, request.data.get("channel", "whatsapp"))
        return Response(self.get_serializer(inv).data)

    @action(detail=True, methods=["post"], url_path="unmark-sent")
    def unmark_sent(self, request, pk=None):
        inv = services.unmark_sent(self.get_object(), request.user)
        return Response(self.get_serializer(inv).data)

    @action(detail=True, methods=["get"])
    def qr(self, request, pk=None):
        return HttpResponse(services.qr_png(self.get_object()), content_type="image/png")


@api_view(["POST"])
@permission_classes([IsOrgAdminOrManager])
def generate_invitations(request, event_id):
    event = visible_events(request.user).filter(pk=event_id).first()
    if not event:
        raise DomainError("not_found", "Event not found.", 404)
    created = services.generate_for_event(event, request.user)
    return Response({"created": len(created)}, status=201)
