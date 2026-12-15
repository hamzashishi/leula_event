import datetime

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.common.testing import make_event, make_gate_staff, make_org, make_package, make_user
from apps.events.models import EventStaff
from apps.packages.models import PackageCode


class OrganisationIsolationTests(APITestCase):
    def setUp(self):
        self.org_a, self.org_b = make_org("A"), make_org("B")
        self.admin_a = make_user(Role.ORG_ADMIN, self.org_a)
        self.event_a = make_event(self.org_a, "Event A")
        self.event_b = make_event(self.org_b, "Event B")

    def test_organisation_sees_only_its_own_events(self):
        self.client.force_authenticate(self.admin_a)
        r = self.client.get("/api/v1/events/")
        self.assertEqual([e["title"] for e in r.data["results"]], ["Event A"])
        self.assertEqual(self.client.get(f"/api/v1/events/{self.event_b.id}/").status_code, 404)

    def test_cannot_add_guest_to_another_organisations_event(self):
        self.client.force_authenticate(self.admin_a)
        r = self.client.post("/api/v1/guests/", {"event": self.event_b.id, "full_name": "X"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_event_manager_sees_only_assigned_events(self):
        other = make_event(self.org_a, "Not assigned")
        manager = make_user(Role.EVENT_MANAGER, self.org_a)
        EventStaff.objects.create(event=self.event_a, user=manager)
        self.client.force_authenticate(manager)
        titles = [e["title"] for e in self.client.get("/api/v1/events/").data["results"]]
        self.assertEqual(titles, ["Event A"])
        self.assertNotIn(other.title, titles)

    def test_gate_staff_cannot_use_event_management(self):
        self.client.force_authenticate(make_gate_staff(self.org_a, self.event_a))
        self.assertEqual(self.client.get("/api/v1/events/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/guests/").status_code, 403)


class PackageAssignmentTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.org_admin = make_user(Role.ORG_ADMIN, self.org)
        self.owner = make_user(Role.SUPER_ADMIN)
        self.event = make_event(self.org, with_package=False)
        self.pkg = make_package(PackageCode.LITE)
        self.url = f"/api/v1/events/{self.event.id}/package/"
        self.body = {"package": self.pkg.id, "valid_until": str(timezone.localdate() + datetime.timedelta(days=30))}

    def test_customer_cannot_assign_a_package(self):
        self.client.force_authenticate(self.org_admin)
        self.assertEqual(self.client.put(self.url, self.body, format="json").status_code, 403)

    def test_platform_owner_assigns_a_package_and_it_is_audited(self):
        self.client.force_authenticate(self.owner)
        r = self.client.put(self.url, self.body, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["package"]["name"], "Lite")
        self.client.force_authenticate(self.owner)
        logs = self.client.get("/api/v1/audit-logs/").data["results"]
        self.assertTrue(any(l["action"] == "package.assigned" for l in logs))

    def test_customer_cannot_edit_packages(self):
        self.client.force_authenticate(self.org_admin)
        self.assertEqual(self.client.get("/api/v1/packages/").status_code, 403)
