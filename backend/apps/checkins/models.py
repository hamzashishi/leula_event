from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class CheckInMethod(models.TextChoices):
    QR = "qr", "QR code"
    MANUAL = "manual", "Invitation number"


class CheckInResult(models.TextChoices):
    VALID = "valid", "Valid invitation"
    ALREADY = "already_checked_in", "Already checked in"
    INVALID = "invalid", "Invalid invitation"
    CANCELLED = "cancelled", "Cancelled invitation"
    WRONG_EVENT = "wrong_event", "Wrong event"


class CheckIn(TimeStampedModel):
    """One row per admitted invitation. The OneToOne is the database-level guard against double entry."""

    invitation = models.OneToOneField("invitations.Invitation", on_delete=models.PROTECT, related_name="checkin")
    event = models.ForeignKey("events.Event", on_delete=models.PROTECT, related_name="checkins")
    gate = models.ForeignKey("events.Gate", null=True, blank=True, on_delete=models.SET_NULL, related_name="checkins")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="checkins")
    checked_in_at = models.DateTimeField()
    method = models.CharField(max_length=8, choices=CheckInMethod.choices)
    offline = models.BooleanField(default=False)
    device_time = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["event", "checked_in_at"])]


class CheckInAttempt(TimeStampedModel):
    """Every scan or typed number, successful or not, for the audit trail."""

    event = models.ForeignKey("events.Event", on_delete=models.PROTECT, related_name="checkin_attempts")
    invitation = models.ForeignKey("invitations.Invitation", null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name="attempts")
    gate = models.ForeignKey("events.Gate", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="checkin_attempts")
    raw_value = models.CharField(max_length=255)
    method = models.CharField(max_length=8, choices=CheckInMethod.choices)
    result = models.CharField(max_length=20, choices=CheckInResult.choices)
    offline = models.BooleanField(default=False)
    client_id = models.CharField(max_length=64, null=True, blank=True)  # makes offline sync idempotent
    device_time = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["staff", "client_id"], name="uniq_attempt_client_id")]
        indexes = [models.Index(fields=["event", "result"])]
