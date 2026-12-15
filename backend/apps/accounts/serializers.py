from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from apps.audit import services as audit
from apps.common.utils import normalize_phone
from apps.organizations.models import Organization, OrgStatus

from .models import Role, User


class UserSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source="organization.name", read_only=True, default=None)
    organization_status = serializers.CharField(source="organization.status", read_only=True, default=None)

    class Meta:
        model = User
        fields = ["id", "full_name", "phone", "email", "role", "organization",
                  "organization_name", "organization_status"]


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)


class OtpRequestSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20)


class OtpVerifySerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20)
    code = serializers.CharField(max_length=10)


class RegisterSerializer(serializers.Serializer):
    organization_name = serializers.CharField(max_length=160)
    full_name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True)

    def validate_phone(self, value):
        phone = normalize_phone(value)
        if User.objects.filter(phone=phone).exists():
            raise serializers.ValidationError("This phone number is already registered.")
        return phone

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    @transaction.atomic
    def create(self, vd):
        org = Organization.objects.create(name=vd["organization_name"], email=vd["email"],
                                          phone=vd["phone"], status=OrgStatus.PENDING)
        user = User.objects.create_user(phone=vd["phone"], password=vd["password"],
                                        full_name=vd["full_name"], email=vd["email"],
                                        role=Role.ORG_ADMIN, organization=org)
        audit.log(user, "organization.registered", f"{org.name} registered", target=org, organization=org)
        return user
