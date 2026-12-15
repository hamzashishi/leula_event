from django.db import models

from apps.common.models import TimeStampedModel


class OrgStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ACTIVE = "active", "Active"
    SUSPENDED = "suspended", "Suspended"


class Organization(TimeStampedModel):
    name = models.CharField(max_length=160)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=255, blank=True)
    logo = models.ImageField(upload_to="logos/", blank=True)
    status = models.CharField(max_length=12, choices=OrgStatus.choices, default=OrgStatus.PENDING, db_index=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name
