from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class PackageCode(models.TextChoices):
    BASIC = "basic", "Basic"
    LITE = "lite", "Lite"
    STANDARD = "standard", "Standard"
    PREMIUM = "premium", "Premium"


class Package(TimeStampedModel):
    """Exactly four packages exist. Limits are data, never hard-coded."""

    code = models.CharField(max_length=10, choices=PackageCode.choices, unique=True)
    name = models.CharField(max_length=60)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0)  # reference only
    currency = models.CharField(max_length=3, default="TZS")
    max_guests = models.PositiveIntegerField(default=100)
    max_invitations = models.PositiveIntegerField(default=100)
    whatsapp_allowance = models.PositiveIntegerField(default=0)
    sms_allowance = models.PositiveIntegerField(default=0)
    max_staff = models.PositiveIntegerField(default=1)
    allow_custom_design = models.BooleanField(default=False)
    allow_reports = models.BooleanField(default=False)
    features = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class AssignmentStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    SUSPENDED = "suspended", "Suspended"
    CANCELLED = "cancelled", "Cancelled"


class EventPackage(TimeStampedModel):
    """The package the platform owner assigned to ONE event."""

    event = models.OneToOneField("events.Event", on_delete=models.CASCADE, related_name="package_assignment")
    package = models.ForeignKey(Package, on_delete=models.PROTECT, related_name="assignments")
    valid_until = models.DateField()
    status = models.CharField(max_length=10, choices=AssignmentStatus.choices, default=AssignmentStatus.ACTIVE)
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
