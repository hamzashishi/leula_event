from rest_framework import serializers

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = ["id", "created_at", "actor", "actor_name", "organization", "action",
                  "summary", "target_type", "target_id", "metadata"]
