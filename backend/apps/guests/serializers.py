from rest_framework import serializers

from apps.common.utils import normalize_phone
from apps.events.selectors import visible_events

from .models import Guest


class GuestSerializer(serializers.ModelSerializer):
    invitation_number = serializers.CharField(source="invitation.number", read_only=True, default=None)
    checked_in = serializers.SerializerMethodField()

    class Meta:
        model = Guest
        fields = ["id", "event", "full_name", "phone", "email", "gender", "category",
                  "invitation_number", "checked_in", "created_at"]
        validators = []  # duplicate phones are checked in validate(), phone may be NULL

    def get_checked_in(self, guest):
        inv = getattr(guest, "invitation", None)
        return bool(inv and inv.checked_in_at)

    def validate_event(self, event):
        if not visible_events(self.context["request"].user).filter(pk=event.pk).exists():
            raise serializers.ValidationError("Event not found.")
        return event

    def validate_phone(self, value):
        return normalize_phone(value) or None

    def validate(self, data):
        event = data.get("event") or (self.instance.event if self.instance else None)
        phone = data.get("phone", self.instance.phone if self.instance else None)
        if phone:
            clash = Guest.objects.filter(event=event, phone=phone)
            if self.instance:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError({"phone": "A guest with this phone already exists for this event."})
        return data
