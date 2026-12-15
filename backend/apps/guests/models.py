from django.db import models

from apps.common.models import TimeStampedModel


class GuestCategory(models.TextChoices):
    VIP = "vip", "VIP"
    FAMILY = "family", "Family"
    FRIENDS = "friends", "Friends"
    GENERAL = "general", "General"
    CORPORATE = "corporate", "Corporate"
    STAFF = "staff", "Staff"
    OTHER = "other", "Other"


class Guest(TimeStampedModel):
    event = models.ForeignKey("events.Event", on_delete=models.CASCADE, related_name="guests")
    full_name = models.CharField(max_length=160)
    phone = models.CharField(max_length=20, null=True, blank=True)  # NULL when unknown, so unique works
    email = models.EmailField(blank=True)
    gender = models.CharField(max_length=10, blank=True)
    category = models.CharField(max_length=12, choices=GuestCategory.choices, default=GuestCategory.GENERAL)

    class Meta:
        ordering = ["full_name"]
        constraints = [models.UniqueConstraint(fields=["event", "phone"], name="uniq_guest_phone_per_event")]
        indexes = [models.Index(fields=["event", "category"])]

    def __str__(self):
        return self.full_name
