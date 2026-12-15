from django.db import models

from apps.common.models import TimeStampedModel


class SequenceCounter(models.Model):
    """Locked row used to hand out invitation numbers one at a time."""

    key = models.CharField(max_length=40, unique=True)
    value = models.PositiveBigIntegerField(default=0)


class InvitationStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    CANCELLED = "cancelled", "Cancelled"


class Invitation(TimeStampedModel):
    guest = models.OneToOneField("guests.Guest", on_delete=models.CASCADE, related_name="invitation")
    event = models.ForeignKey("events.Event", on_delete=models.CASCADE, related_name="invitations")
    number = models.CharField(max_length=30, unique=True)   # e.g. EVT-2026-000123
    token = models.CharField(max_length=64, unique=True)    # secret in the QR, no personal data
    status = models.CharField(max_length=10, choices=InvitationStatus.choices,
                              default=InvitationStatus.ACTIVE, db_index=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)   # when the organiser sent it (by hand or later automatically)
    sent_via = models.CharField(max_length=12, blank=True)   # whatsapp, sms or other

    class Meta:
        ordering = ["number"]
        indexes = [models.Index(fields=["event", "status"])]

    def __str__(self):
        return self.number
