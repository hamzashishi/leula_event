"""Small factories used by the test-suite."""
import datetime
from itertools import count

from django.utils import timezone

from apps.accounts.models import Role, User
from apps.events.models import Event, EventStaff
from apps.organizations.models import Organization, OrgStatus
from apps.packages.models import Package, PackageCode
from apps.packages.services import assign_package

_n = count(1)


def make_org(name="Org", status=OrgStatus.ACTIVE):
    return Organization.objects.create(name=f"{name} {next(_n)}", status=status)


def make_user(role=Role.ORG_ADMIN, org=None, password="Str0ng-pass!"):
    n = next(_n)
    return User.objects.create_user(phone=f"+2557000{n:05d}", password=password,
                                    full_name=f"User {n}", role=role, organization=org)


def make_package(code=PackageCode.STANDARD, **kw):
    defaults = dict(name=code.label, price=100000, max_guests=100, max_invitations=100,
                    whatsapp_allowance=100, sms_allowance=100, max_staff=5)
    defaults.update(kw)
    pkg, _ = Package.objects.update_or_create(code=code, defaults=defaults)
    return pkg


def make_event(org, title="Wedding", with_package=True, **pkg_kw):
    event = Event.objects.create(organization=org, title=title, category="wedding",
                                 date=timezone.localdate() + datetime.timedelta(days=30))
    if with_package:
        admin = make_user(Role.SUPER_ADMIN)
        assign_package(event, make_package(**pkg_kw), timezone.localdate() + datetime.timedelta(days=60), admin)
    return event


def make_gate_staff(org, event, gate=None):
    user = make_user(Role.GATE_STAFF, org)
    EventStaff.objects.create(event=event, user=user, gate=gate)
    return user
