import re

from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.common.testing import make_event, make_org, make_user
from apps.guests.models import Guest
from apps.invitations.models import Invitation


class InvitationGenerationTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.admin = make_user(Role.ORG_ADMIN, self.org)
        self.client.force_authenticate(self.admin)

    def _guests(self, event, n):
        for i in range(n):
            Guest.objects.create(event=event, full_name=f"Guest {i}", phone=f"+25571300{i:04d}")

    def test_every_guest_gets_a_unique_number_and_token(self):
        event = make_event(self.org)
        self._guests(event, 30)
        r = self.client.post(f"/api/v1/events/{event.id}/invitations/generate/")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["created"], 30)
        invs = Invitation.objects.filter(event=event)
        self.assertEqual(len({i.number for i in invs}), 30)
        self.assertEqual(len({i.token for i in invs}), 30)
        self.assertTrue(all(re.fullmatch(r"[A-HJKMNP-Z2-9]{8}", i.number) for i in invs))

    def test_generating_twice_does_not_create_duplicates(self):
        event = make_event(self.org)
        self._guests(event, 3)
        self.client.post(f"/api/v1/events/{event.id}/invitations/generate/")
        r = self.client.post(f"/api/v1/events/{event.id}/invitations/generate/")
        self.assertEqual(r.data["created"], 0)
        self.assertEqual(Invitation.objects.filter(event=event).count(), 3)

    def test_numbers_are_never_reused_across_events(self):
        e1, e2 = make_event(self.org, "One"), make_event(self.org, "Two")
        self._guests(e1, 2)
        Guest.objects.create(event=e2, full_name="Other", phone="+255713999999")
        self.client.post(f"/api/v1/events/{e1.id}/invitations/generate/")
        self.client.post(f"/api/v1/events/{e2.id}/invitations/generate/")
        numbers = list(Invitation.objects.values_list("number", flat=True))
        self.assertEqual(len(numbers), len(set(numbers)))

    def test_invitation_limit_is_enforced_on_the_server(self):
        event = make_event(self.org, max_guests=10, max_invitations=2)
        self._guests(event, 3)
        r = self.client.post(f"/api/v1/events/{event.id}/invitations/generate/")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(Invitation.objects.filter(event=event).count(), 0)

    def test_qr_contains_only_a_token_url_never_personal_data(self):
        event = make_event(self.org)
        self._guests(event, 1)
        self.client.post(f"/api/v1/events/{event.id}/invitations/generate/")
        inv = Invitation.objects.get()
        data = self.client.get(f"/api/v1/invitations/{inv.id}/").data
        self.assertIn(inv.token, data["verify_url"])
        self.assertNotIn("Guest", data["verify_url"])
        self.assertEqual(self.client.get(f"/api/v1/invitations/{inv.id}/qr/")["Content-Type"], "image/png")


class SentTrackingTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.admin = make_user(Role.ORG_ADMIN, self.org)
        self.event = make_event(self.org)
        for i in range(3):
            Guest.objects.create(event=self.event, full_name=f"Guest {i}", phone=f"+25571400{i:04d}")
        self.client.force_authenticate(self.admin)
        self.client.post(f"/api/v1/events/{self.event.id}/invitations/generate/")
        self.inv = Invitation.objects.filter(event=self.event).first()

    def test_mark_sent_filter_and_unmark(self):
        r = self.client.post(f"/api/v1/invitations/{self.inv.id}/mark-sent/", {"channel": "whatsapp"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["sent_via"], "whatsapp")
        self.assertIsNotNone(r.data["sent_at"])
        url = f"/api/v1/invitations/?event={self.event.id}&sent="
        self.assertEqual(self.client.get(url + "true").data["count"], 1)
        self.assertEqual(self.client.get(url + "false").data["count"], 2)
        r = self.client.post(f"/api/v1/invitations/{self.inv.id}/unmark-sent/")
        self.assertIsNone(r.data["sent_at"])
        self.assertEqual(self.client.get(url + "true").data["count"], 0)

    def test_bad_channel_rejected(self):
        r = self.client.post(f"/api/v1/invitations/{self.inv.id}/mark-sent/", {"channel": "pigeon"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_other_organisation_cannot_mark_my_invitation(self):
        self.client.force_authenticate(make_user(Role.ORG_ADMIN, make_org("Other")))
        r = self.client.post(f"/api/v1/invitations/{self.inv.id}/mark-sent/", {"channel": "sms"}, format="json")
        self.assertEqual(r.status_code, 404)
