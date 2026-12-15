from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.common.testing import make_event, make_org, make_user


class GuestLimitTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.admin = make_user(Role.ORG_ADMIN, self.org)
        self.client.force_authenticate(self.admin)

    def _add(self, event, name, phone=None):
        return self.client.post("/api/v1/guests/", {"event": event.id, "full_name": name,
                                                    "phone": phone, "category": "vip"}, format="json")

    def test_no_package_blocks_adding_guests(self):
        event = make_event(self.org, with_package=False)
        r = self._add(event, "Said")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "no_active_package")

    def test_package_guest_limit_is_enforced_on_the_server(self):
        event = make_event(self.org, max_guests=2)
        self.assertEqual(self._add(event, "One", "0713000001").status_code, 201)
        self.assertEqual(self._add(event, "Two", "0713000002").status_code, 201)
        r = self._add(event, "Three", "0713000003")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "package_limit")

    def test_duplicate_phone_is_rejected(self):
        event = make_event(self.org)
        self._add(event, "One", "0713000001")
        self.assertEqual(self._add(event, "Same phone", "+255713000001").status_code, 400)

    def test_csv_import_reports_duplicates_and_errors(self):
        event = make_event(self.org)
        csv_data = ("name,phone,category\n"
                    "Said Hamza,0713000001,VIP\n"
                    "Amina Juma,0713000002,Family\n"
                    "Duplicate,0713000001,VIP\n"
                    ",0713000003,VIP\n"
                    "Bad Phone,abc,VIP\n")
        f = SimpleUploadedFile("guests.csv", csv_data.encode(), content_type="text/csv")
        r = self.client.post("/api/v1/guests/import/", {"event": event.id, "file": f}, format="multipart")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["created"], 2)
        self.assertEqual(len(r.data["duplicates"]), 1)
        self.assertEqual(len(r.data["errors"]), 2)

    def test_csv_import_cannot_bypass_the_package_limit(self):
        event = make_event(self.org, max_guests=1)
        f = SimpleUploadedFile("g.csv", b"name,phone\nA,0713000001\nB,0713000002\n", content_type="text/csv")
        r = self.client.post("/api/v1/guests/import/", {"event": event.id, "file": f}, format="multipart")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(event.guests.count(), 0)
