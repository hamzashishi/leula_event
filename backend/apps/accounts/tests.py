from unittest.mock import patch

from django.core.cache import cache

from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.common.testing import make_event, make_gate_staff, make_org, make_user


class RegistrationAndLoginTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate-limit counters

    def test_register_creates_pending_organisation_and_can_login(self):
        r = self.client.post("/api/v1/auth/register/", {
            "organization_name": "Amani Weddings", "full_name": "Amani Juma", "email": "amani@example.com",
            "phone": "0713 000 111", "password": "Str0ng-pass!x"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["user"]["organization_status"], "pending")
        self.assertEqual(r.data["user"]["phone"], "+255713000111")
        r = self.client.post("/api/v1/auth/login/", {"identifier": "amani@example.com",
                                                    "password": "Str0ng-pass!x"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)

    def test_pending_organisation_cannot_create_events(self):
        self.client.post("/api/v1/auth/register/", {
            "organization_name": "New Org", "full_name": "N O", "email": "n@example.com",
            "phone": "0713000222", "password": "Str0ng-pass!x"}, format="json")
        token = self.client.post("/api/v1/auth/login/", {"identifier": "n@example.com",
                                                        "password": "Str0ng-pass!x"}, format="json").data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        r = self.client.post("/api/v1/events/", {"title": "Party", "category": "birthday", "date": "2030-01-01"},
                             format="json")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "org_inactive")

    def test_wrong_password_is_rejected(self):
        user = make_user(Role.ORG_ADMIN, make_org())
        r = self.client.post("/api/v1/auth/login/", {"identifier": user.phone, "password": "nope"}, format="json")
        self.assertEqual(r.status_code, 401)


class SmsCodeLoginTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate-limit counters
        org = make_org()
        self.staff = make_gate_staff(org, make_event(org))

    def _request_code(self, phone=None):
        with patch("apps.accounts.services.send_sms") as sms:
            r = self.client.post("/api/v1/auth/otp/request/", {"phone": phone or self.staff.phone}, format="json")
        self.assertEqual(r.status_code, 200)
        return sms

    def _code_from(self, sms):
        return sms.call_args[0][1].split("code is ")[1].split(".")[0]

    def test_code_login_works_once(self):
        sms = self._request_code()
        code = self._code_from(sms)
        r = self.client.post("/api/v1/auth/otp/verify/", {"phone": self.staff.phone, "code": code}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["user"]["role"], "gate_staff")
        r = self.client.post("/api/v1/auth/otp/verify/", {"phone": self.staff.phone, "code": code}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_unknown_number_gets_the_same_answer_and_no_sms(self):
        sms = self._request_code("+255799999999")
        sms.assert_not_called()

    def test_code_locks_after_too_many_wrong_attempts(self):
        sms = self._request_code()
        code = self._code_from(sms)
        wrong = "0000" if code != "0000" else "1111"
        for _ in range(5):
            self.client.post("/api/v1/auth/otp/verify/", {"phone": self.staff.phone, "code": wrong}, format="json")
        r = self.client.post("/api/v1/auth/otp/verify/", {"phone": self.staff.phone, "code": code}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_disabled_staff_cannot_log_in(self):
        self.staff.is_active = False
        self.staff.save()
        sms = self._request_code()
        sms.assert_not_called()
