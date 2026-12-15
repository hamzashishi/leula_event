from unittest.mock import patch

from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from apps.common.testing import make_event, make_org, make_user
from apps.events.models import Gate


class StaffManagementTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.admin = make_user(Role.ORG_ADMIN, self.org)
        self.event = make_event(self.org, max_staff=2)
        self.gate = Gate.objects.create(event=self.event, name="Main gate")
        self.client.force_authenticate(self.admin)

    def _add(self, name, phone, role="gate_staff"):
        with patch("apps.staff.services.send_sms"):
            return self.client.post("/api/v1/staff/", {"event": self.event.id, "gate": self.gate.id,
                                                       "full_name": name, "phone": phone, "role": role}, format="json")

    def test_organiser_adds_edits_disables_and_deletes_staff(self):
        r = self._add("Juma K.", "0713000111")
        self.assertEqual(r.status_code, 201)
        sid = r.data["id"]
        self.assertEqual(r.data["role"], "gate_staff")
        self.assertEqual(self.client.patch(f"/api/v1/staff/{sid}/", {"full_name": "Juma Kassim"},
                                           format="json").data["full_name"], "Juma Kassim")
        self.assertFalse(self.client.post(f"/api/v1/staff/{sid}/disable/").data["is_active"])
        self.assertTrue(self.client.post(f"/api/v1/staff/{sid}/enable/").data["is_active"])
        self.assertEqual(self.client.delete(f"/api/v1/staff/{sid}/").status_code, 204)
        user = User.objects.get(phone="+255713000111")
        self.assertFalse(user.is_active)
        self.assertIsNotNone(user.deleted_at)
        self.assertEqual(self.client.get("/api/v1/staff/").data["count"], 0)

    def test_staff_limit_of_the_package_is_enforced(self):
        self.assertEqual(self._add("A", "0713000111").status_code, 201)
        self.assertEqual(self._add("B", "0713000112").status_code, 201)
        r = self._add("C", "0713000113")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "package_limit")

    def test_phone_cannot_be_registered_twice(self):
        self._add("A", "0713000111")
        self.assertEqual(self._add("B", "+255713000111").status_code, 400)

    def test_other_organisation_cannot_manage_this_staff(self):
        sid = self._add("A", "0713000111").data["id"]
        other_admin = make_user(Role.ORG_ADMIN, make_org("Other"))
        self.client.force_authenticate(other_admin)
        self.assertEqual(self.client.delete(f"/api/v1/staff/{sid}/").status_code, 404)

    def test_gate_staff_cannot_add_staff(self):
        gate_user = make_user(Role.GATE_STAFF, self.org)
        self.client.force_authenticate(gate_user)
        self.assertEqual(self._add("X", "0713000999").status_code, 403)
