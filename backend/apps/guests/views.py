from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.common.exceptions import DomainError
from apps.common.permissions import IsOrgAdminOrManager
from apps.events.selectors import visible_events
from apps.packages.services import ensure_can_add_guests

from . import services
from .models import Guest
from .serializers import GuestSerializer


class GuestViewSet(viewsets.ModelViewSet):
    serializer_class = GuestSerializer
    permission_classes = [IsOrgAdminOrManager]
    filterset_fields = ["event", "category"]
    search_fields = ["full_name", "phone", "email", "invitation__number"]

    def get_queryset(self):
        return (Guest.objects.filter(event__in=visible_events(self.request.user))
                .select_related("invitation"))

    def perform_create(self, serializer):
        ensure_can_add_guests(serializer.validated_data["event"], 1)
        serializer.save()

    def perform_destroy(self, guest):
        inv = getattr(guest, "invitation", None)
        if inv and inv.checked_in_at:
            raise DomainError("checked_in", "This guest has already checked in and cannot be deleted.")
        guest.delete()

    @action(detail=False, methods=["post"], parser_classes=[MultiPartParser, FormParser], url_path="import")
    def import_file(self, request):
        event = visible_events(request.user).filter(pk=request.data.get("event")).first()
        upload = request.FILES.get("file")
        if not event or not upload:
            raise DomainError("bad_request", "Send 'event' and a 'file' (.csv or .xlsx).")
        return Response(services.import_guests(event, upload), status=201)
