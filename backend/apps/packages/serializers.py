from rest_framework import serializers

from .models import EventPackage, Package


class PackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Package
        fields = ["id", "code", "name", "description", "price", "currency", "max_guests",
                  "max_invitations", "whatsapp_allowance", "sms_allowance", "max_staff",
                  "allow_custom_design", "allow_reports", "features", "is_active"]
        read_only_fields = ["code"]


class EventPackageSerializer(serializers.ModelSerializer):
    package_name = serializers.CharField(source="package.name", read_only=True)

    class Meta:
        model = EventPackage
        fields = ["event", "package", "package_name", "valid_until", "status"]
        read_only_fields = ["event", "status"]
