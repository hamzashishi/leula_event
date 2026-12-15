from rest_framework import serializers

from apps.packages.services import get_active_assignment

from .models import Event, Gate
from .selectors import visible_events


class EventSerializer(serializers.ModelSerializer):
    guest_count = serializers.IntegerField(read_only=True, default=0)
    package = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = ["id", "organization", "title", "category", "host_name", "description", "date",
                  "start_time", "end_time", "venue", "address", "map_link", "dress_code",
                  "contact_phone", "image", "status", "guest_count", "package", "created_at"]
        read_only_fields = ["organization", "created_at"]

    def get_package(self, event):
        a = get_active_assignment(event)
        return {"name": a.package.name, "valid_until": a.valid_until} if a else None


class AssignPackageSerializer(serializers.Serializer):
    package = serializers.IntegerField()
    valid_until = serializers.DateField()


class GateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Gate
        fields = ["id", "event", "name"]

    def validate_event(self, event):
        if not visible_events(self.context["request"].user).filter(pk=event.pk).exists():
            raise serializers.ValidationError("Event not found.")
        return event
