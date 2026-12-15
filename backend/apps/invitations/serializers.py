from rest_framework import serializers

from .models import Invitation
from .services import verify_url


class InvitationSerializer(serializers.ModelSerializer):
    guest_name = serializers.CharField(source="guest.full_name", read_only=True)
    guest_phone = serializers.CharField(source="guest.phone", read_only=True)
    category = serializers.CharField(source="guest.category", read_only=True)
    verify_url = serializers.SerializerMethodField()

    class Meta:
        model = Invitation
        fields = ["id", "event", "guest", "guest_name", "guest_phone", "category", "number",
                  "status", "checked_in_at", "sent_at", "sent_via", "verify_url", "created_at"]

    def get_verify_url(self, inv):
        return verify_url(inv)
