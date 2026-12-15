from rest_framework import serializers

from .models import Organization


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = ["id", "name", "email", "phone", "address", "logo", "status", "created_at"]
        read_only_fields = ["status", "created_at"]
