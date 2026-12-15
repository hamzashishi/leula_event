from rest_framework import serializers

from apps.events.models import Event
from apps.events.selectors import visible_events

from .models import CardDesign, CardTemplate, MediaAsset
from .validators import clean_doc

CATEGORIES = ["wedding", "birthday", "graduation", "corporate", "engagement", "traditional", "custom"]


class CardDesignListSerializer(serializers.ModelSerializer):
    class Meta:
        model = CardDesign
        fields = ["id", "event", "name", "category", "is_primary", "created_at", "updated_at"]


class CardDesignSerializer(serializers.ModelSerializer):
    event = serializers.PrimaryKeyRelatedField(queryset=Event.objects.all())
    category = serializers.ChoiceField(choices=CATEGORIES, default="custom")

    class Meta:
        model = CardDesign
        fields = ["id", "event", "name", "category", "data", "is_primary", "created_at", "updated_at"]
        read_only_fields = ["is_primary"]

    def validate_event(self, event):
        if not visible_events(self.context["request"].user).filter(pk=event.pk).exists():
            raise serializers.ValidationError("Event not found.")
        return event

    def validate_data(self, value):
        return clean_doc(value)


class CardTemplateSerializer(serializers.ModelSerializer):
    category = serializers.ChoiceField(choices=CATEGORIES, default="custom")

    class Meta:
        model = CardTemplate
        fields = ["id", "name", "category", "data", "created_at"]

    def validate_data(self, value):
        return clean_doc(value)


class MediaAssetSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = ["id", "kind", "name", "url", "width", "height", "created_at"]

    def get_url(self, asset):
        return self.context["request"].build_absolute_uri(asset.image.url)


class AssetUploadSerializer(serializers.Serializer):
    event = serializers.PrimaryKeyRelatedField(queryset=Event.objects.all())
    kind = serializers.ChoiceField(choices=MediaAsset.Kind.values, default="photo")
    name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    file = serializers.ImageField()

    def validate_event(self, event):
        if not visible_events(self.context["request"].user).filter(pk=event.pk).exists():
            raise serializers.ValidationError("Event not found.")
        return event
