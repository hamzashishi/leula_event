from django.db.models import Count, Q
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.common.permissions import CanScan
from apps.events.models import EventStaff
from apps.events.selectors import visible_events
from apps.invitations.models import InvitationStatus

from . import services
from .serializers import SyncSerializer, VerifySerializer


class VerifyView(APIView):
    """QR scan or typed invitation number. Always answers 200 with a 'result' field."""

    permission_classes = [CanScan]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "checkin"

    def post(self, request):
        s = VerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        return Response(services.verify(request.user, d["event"], d["value"], d["method"], gate_id=d.get("gate")))


class SyncView(APIView):
    permission_classes = [CanScan]

    def post(self, request):
        s = SyncSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response({"results": services.sync_offline(request.user, s.validated_data["items"])})


class GateEventsView(APIView):
    """Events (with gates and live counts) that this person may work on."""

    permission_classes = [CanScan]

    def get(self, request):
        events = (visible_events(request.user).prefetch_related("gates")
                  .annotate(total=Count("invitations", filter=Q(invitations__status=InvitationStatus.ACTIVE), distinct=True),
                            checked_in=Count("checkins", distinct=True)))
        mine = dict(EventStaff.objects.filter(user=request.user).values_list("event_id", "gate_id"))
        return Response([{
            "id": e.id, "title": e.title, "date": e.date, "venue": e.venue, "status": e.status,
            "total": e.total, "checked_in": e.checked_in, "my_gate": mine.get(e.id),
            "gates": [{"id": g.id, "name": g.name} for g in e.gates.all()],
        } for e in events])


class ManifestView(APIView):
    """Download the guest list (hashed) so this phone can keep checking guests in without internet."""

    permission_classes = [CanScan]

    def get(self, request, event_id):
        return Response(services.manifest(request.user, event_id))
