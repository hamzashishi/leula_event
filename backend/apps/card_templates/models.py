from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class CardDesign(TimeStampedModel):
    """An editable invitation card (front and back) stored as structured JSON."""

    organization = models.ForeignKey("organizations.Organization", on_delete=models.CASCADE, related_name="card_designs")
    event = models.ForeignKey("events.Event", on_delete=models.CASCADE, related_name="card_designs")
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, default="wedding")
    data = models.JSONField(default=dict)
    is_primary = models.BooleanField(default=False)   # the design used for every guest invitation
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-updated_at"]
        indexes = [models.Index(fields=["event", "is_primary"])]


class CardTemplate(TimeStampedModel):
    """A design an organisation saved to reuse for other events."""

    organization = models.ForeignKey("organizations.Organization", on_delete=models.CASCADE, related_name="card_templates")
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, default="wedding")
    data = models.JSONField(default=dict)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]


class MediaAsset(TimeStampedModel):
    """A picture in the organisation's library: photos, logos, decorations, backgrounds."""

    class Kind(models.TextChoices):
        PHOTO = "photo", "Photo"
        LOGO = "logo", "Logo"
        DECORATION = "decoration", "Decoration"
        BACKGROUND = "background", "Background"

    organization = models.ForeignKey("organizations.Organization", on_delete=models.CASCADE, related_name="media_assets")
    event = models.ForeignKey("events.Event", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.PHOTO)
    name = models.CharField(max_length=120, blank=True)
    image = models.ImageField(upload_to="assets/")
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                    on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]
