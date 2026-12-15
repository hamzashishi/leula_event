from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.permissions import IsOrgAdmin
from apps.events.models import EventStaff, Gate

from . import services
from .serializers import StaffCreateSerializer, StaffSerializer, StaffUpdateSerializer


class StaffViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """The organiser adds, edits, disables and deletes staff. Staff never register themselves."""

    serializer_class = StaffSerializer
    permission_classes = [IsOrgAdmin]
    filterset_fields = ["event"]
    search_fields = ["user__full_name", "user__phone"]

    def get_queryset(self):
        return (EventStaff.objects.filter(event__organization_id=self.request.user.organization_id,
                                          user__deleted_at__isnull=True)
                        .select_related("user", "event", "gate").order_by("-id"))

    def create(self, request):
        s = StaffCreateSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        a = services.add_staff(request.user, **s.validated_data)
        return Response(StaffSerializer(a).data, status=201)

    def partial_update(self, request, pk=None):
        a = self.get_object()
        s = StaffUpdateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        gate_given = "gate" in d
        gate = None
        if gate_given and d["gate"]:
            gate = Gate.objects.filter(pk=d["gate"], event__organization_id=request.user.organization_id).first()
        d.pop("gate", None)
        services.update_staff(request.user, a, gate=gate, gate_given=gate_given, **d)
        return Response(StaffSerializer(EventStaff.objects.get(pk=a.pk)).data)

    def destroy(self, request, pk=None):
        services.delete_staff(request.user, self.get_object())
        return Response(status=204)

    @action(detail=True, methods=["post"])
    def disable(self, request, pk=None):
        services.set_active(request.user, self.get_object(), False)
        return Response(StaffSerializer(self.get_object()).data)

    @action(detail=True, methods=["post"])
    def enable(self, request, pk=None):
        services.set_active(request.user, self.get_object(), True)
        return Response(StaffSerializer(self.get_object()).data)
