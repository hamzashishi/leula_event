from rest_framework import serializers

from apps.events.models import EventStaff, Gate
from apps.events.selectors import visible_events


class StaffSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name")
    phone = serializers.CharField(source="user.phone")
    role = serializers.CharField(source="user.role")
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    event_title = serializers.CharField(source="event.title", read_only=True)
    gate_name = serializers.CharField(source="gate.name", read_only=True, default=None)

    class Meta:
        model = EventStaff
        fields = ["id", "event", "event_title", "gate", "gate_name", "full_name", "phone", "role", "is_active"]


class StaffCreateSerializer(serializers.Serializer):
    event = serializers.IntegerField()
    gate = serializers.IntegerField(required=False, allow_null=True)
    full_name = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=20)
    role = serializers.ChoiceField(choices=["gate_staff", "event_manager"])

    def validate(self, data):
        request = self.context["request"]
        event = visible_events(request.user).filter(pk=data["event"]).first()
        if not event:
            raise serializers.ValidationError({"event": "Event not found."})
        data["event"] = event
        if data.get("gate"):
            gate = Gate.objects.filter(pk=data["gate"], event=event).first()
            if not gate:
                raise serializers.ValidationError({"gate": "Gate not found for this event."})
            data["gate"] = gate
        else:
            data["gate"] = None
        return data


class StaffUpdateSerializer(serializers.Serializer):
    gate = serializers.IntegerField(required=False, allow_null=True)
    full_name = serializers.CharField(max_length=120, required=False)
    phone = serializers.CharField(max_length=20, required=False)
    role = serializers.ChoiceField(choices=["gate_staff", "event_manager"], required=False)
