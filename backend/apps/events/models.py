from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class EventCategory(models.TextChoices):
    WEDDING = "wedding", "Wedding"
    BIRTHDAY = "birthday", "Birthday"
    GRADUATION = "graduation", "Graduation"
    SEND_OFF = "send_off", "Send-off"
    ENGAGEMENT = "engagement", "Engagement"
    BABY_SHOWER = "baby_shower", "Baby shower"
    CORPORATE = "corporate", "Corporate event"
    CONFERENCE = "conference", "Conference"
    RELIGIOUS = "religious", "Religious event"
    ANNIVERSARY = "anniversary", "Anniversary"
    OTHER = "other", "Other"


class EventStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    UPCOMING = "upcoming", "Upcoming"
    ONGOING = "ongoing", "Ongoing"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class Event(TimeStampedModel):
    organization = models.ForeignKey("organizations.Organization", on_delete=models.PROTECT, related_name="events")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name="+")
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=EventCategory.choices, default=EventCategory.OTHER)
    host_name = models.CharField(max_length=160, blank=True)
    description = models.TextField(blank=True)
    date = models.DateField(db_index=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    venue = models.CharField(max_length=200, blank=True)
    address = models.CharField(max_length=255, blank=True)
    map_link = models.URLField(blank=True)
    dress_code = models.CharField(max_length=120, blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    image = models.ImageField(upload_to="events/", blank=True)
    status = models.CharField(max_length=12, choices=EventStatus.choices, default=EventStatus.DRAFT, db_index=True)

    class Meta:
        ordering = ["-date", "-id"]
        indexes = [models.Index(fields=["organization", "status"])]

    def __str__(self):
        return self.title


class Gate(TimeStampedModel):
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="gates")
    name = models.CharField(max_length=80)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "name"], name="uniq_gate_name_per_event")]
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.event_id})"


class EventStaff(TimeStampedModel):
    """Links a staff member to the one event (and gate) they may work on."""

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="staff_assignments")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="event_assignments")
    gate = models.ForeignKey(Gate, null=True, blank=True, on_delete=models.SET_NULL, related_name="staff")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "user"], name="uniq_staff_per_event")]
