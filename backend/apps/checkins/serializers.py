from rest_framework import serializers

from .models import CheckInMethod


class VerifySerializer(serializers.Serializer):
    event = serializers.IntegerField()
    gate = serializers.IntegerField(required=False, allow_null=True)
    value = serializers.CharField(max_length=255)
    method = serializers.ChoiceField(choices=CheckInMethod.values)


class SyncItemSerializer(VerifySerializer):
    client_id = serializers.CharField(max_length=64)
    device_time = serializers.DateTimeField()


class SyncSerializer(serializers.Serializer):
    items = SyncItemSerializer(many=True, max_length=500)
