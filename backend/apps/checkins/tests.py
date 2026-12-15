import threading
import unittest

from django.conf import settings
from django.db import connection
from django.test import TransactionTestCase
from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.checkins import services
from apps.checkins.models import CheckIn, CheckInAttempt
from apps.common.exceptions import DomainError
from apps.common.testing import make_event, make_gate_staff, make_org, make_user
from apps.events.models import Gate
from apps.guests.models import Guest
from apps.invitations import services as inv_services
from apps.invitations.models import Invitation


def _setup(org=None, **pkg):
    org = org or make_org()
    event = make_event(org, **pkg)
    gate = Gate.objects.create(event=event, name="Main gate")
    staff = make_gate_staff(org, event, gate)
    guest = Guest.objects.create(event=event, full_name="Said Hamza", phone="+255713000123", category="vip")
    inv_services.generate_for_event(event, make_user(Role.ORG_ADMIN, org))
    return org, event, gate, staff, Invitation.objects.get(guest=guest)


class VerificationTests(APITestCase):
    def setUp(self):
        self.org, self.event, self.gate, self.staff, self.inv = _setup()

    def verify(self, value, method="qr", event=None, user=None):
        gate_id = self.gate.id if event is None else None   # the gate belongs to the first event only
        return services.verify(user or self.staff, (event or self.event).id, value, method, gate_id=gate_id)

    def test_valid_qr_then_already_checked_in(self):
        first = self.verify(self.inv.token)
        self.assertEqual(first["result"], "valid")
        self.assertEqual(first["guest_name"], "Said Hamza")
        second = self.verify(self.inv.token)
        self.assertEqual(second["result"], "already_checked_in")
        self.assertEqual(second["gate"], "Main gate")
        self.assertEqual(CheckIn.objects.count(), 1)

    def test_manual_number_gives_the_same_results(self):
        self.assertEqual(self.verify(self.inv.number.lower(), "manual")["result"], "valid")
        self.assertEqual(self.verify(self.inv.number, "manual")["result"], "already_checked_in")

    def test_qr_url_and_raw_token_both_work(self):
        self.assertEqual(self.verify(inv_services.verify_url(self.inv))["result"], "valid")

    def test_invalid_code(self):
        self.assertEqual(self.verify("not-a-real-token")["result"], "invalid")
        self.assertEqual(self.verify("EVT-2026-999999", "manual")["result"], "invalid")

    def test_cancelled_invitation(self):
        inv_services.cancel(self.inv, make_user(Role.ORG_ADMIN, self.org))
        self.assertEqual(self.verify(self.inv.token)["result"], "cancelled")
        self.assertEqual(CheckIn.objects.count(), 0)

    def test_wrong_event_does_not_reveal_guest_details(self):
        other_event = make_event(self.org, "Other event")
        EventStaffLink = type(self.event.staff_assignments.first())
        EventStaffLink.objects.create(event=other_event, user=self.staff)
        res = self.verify(self.inv.token, event=other_event)
        self.assertEqual(res["result"], "wrong_event")
        self.assertNotIn("guest_name", res)
        self.assertEqual(CheckIn.objects.count(), 0)

    def test_invitation_from_another_organisation_is_wrong_event(self):
        other_org, other_event, _, _, other_inv = _setup()
        self.assertEqual(self.verify(other_inv.token)["result"], "wrong_event")

    def test_every_attempt_is_recorded(self):
        self.verify(self.inv.token)
        self.verify(self.inv.token)
        self.verify("bad")
        self.assertEqual(CheckInAttempt.objects.count(), 3)

    def test_unassigned_gate_staff_is_refused(self):
        outsider = make_user(Role.GATE_STAFF, self.org)
        with self.assertRaises(DomainError) as ctx:
            self.verify(self.inv.token, user=outsider)
        self.assertEqual(ctx.exception.status, 403)

    def test_disabled_staff_is_refused(self):
        self.staff.is_active = False
        self.staff.save()
        with self.assertRaises(DomainError):
            self.verify(self.inv.token)

    def test_event_without_active_package_cannot_check_in(self):
        self.event.package_assignment.delete()
        with self.assertRaises(DomainError) as ctx:
            self.verify(self.inv.token)
        self.assertEqual(ctx.exception.code, "no_active_package")

    def test_api_endpoint_and_gate_events(self):
        self.client.force_authenticate(self.staff)
        r = self.client.post("/api/v1/checkin/verify/", {"event": self.event.id, "gate": self.gate.id,
                                                         "value": self.inv.number, "method": "manual"}, format="json")
        self.assertEqual((r.status_code, r.data["result"]), (200, "valid"))
        events = self.client.get("/api/v1/gate/events/").data
        self.assertEqual((events[0]["total"], events[0]["checked_in"]), (1, 1))


class OfflineSyncTests(APITestCase):
    def setUp(self):
        self.org, self.event, self.gate, self.staff, self.inv = _setup()

    def _item(self, cid, value, when):
        return {"event": self.event.id, "gate": self.gate.id, "value": value, "method": "manual",
                "client_id": cid, "device_time": when}

    def test_sync_is_idempotent_and_never_double_counts(self):
        items = [self._item("c1", self.inv.number, "2026-12-12T17:00:00Z")]
        first = services.sync_offline(self.staff, items)
        again = services.sync_offline(self.staff, items)
        self.assertEqual(first[0]["result"], "valid")
        self.assertEqual(again[0]["result"], "valid")      # same stored answer, not a new scan
        self.assertEqual(CheckIn.objects.count(), 1)
        self.assertTrue(CheckIn.objects.get().offline)

    def test_two_offline_devices_scanning_the_same_guest_conflict_safely(self):
        other = make_gate_staff(self.org, self.event, self.gate)
        a = services.sync_offline(self.staff, [self._item("d1", self.inv.number, "2026-12-12T17:00:00Z")])
        b = services.sync_offline(other, [self._item("d2", self.inv.number, "2026-12-12T17:00:05Z")])
        self.assertEqual(a[0]["result"], "valid")
        self.assertEqual(b[0]["result"], "already_checked_in")
        self.assertEqual(CheckIn.objects.count(), 1)


@unittest.skipUnless(settings.DATABASES["default"]["ENGINE"].endswith("mysql"),
                     "Concurrency test needs MySQL (run it in CI or with DB_ENGINE=mysql).")
class SimultaneousCheckInTests(TransactionTestCase):
    def test_same_invitation_is_accepted_only_once_under_parallel_requests(self):
        org, event, gate, staff, inv = _setup()
        others = [make_gate_staff(org, event, gate) for _ in range(7)]
        users, results = [staff] + others, []
        barrier = threading.Barrier(len(users))

        def scan(user):
            try:
                barrier.wait()
                results.append(services.verify(user, event.id, inv.token, "qr", gate_id=gate.id)["result"])
            finally:
                connection.close()

        threads = [threading.Thread(target=scan, args=(u,)) for u in users]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual(results.count("valid"), 1)
        self.assertEqual(results.count("already_checked_in"), len(users) - 1)
        self.assertEqual(CheckIn.objects.count(), 1)


class ManifestTests(APITestCase):
    def setUp(self):
        self.org, self.event, self.gate, self.staff, self.inv = _setup()

    def test_manifest_has_hashes_and_never_the_secret_token(self):
        self.client.force_authenticate(self.staff)
        r = self.client.get(f"/api/v1/gate/events/{self.event.id}/manifest/")
        self.assertEqual(r.status_code, 200)
        item = r.data["items"][0]
        import hashlib
        self.assertEqual(item["h"], hashlib.sha256(self.inv.token.encode()).hexdigest())
        self.assertEqual((item["n"], item["g"], item["s"], item["ci"]), (self.inv.number, "Said Hamza", "active", None))
        self.assertNotIn(self.inv.token, str(r.data))

    def test_manifest_shows_who_already_entered(self):
        services.verify(self.staff, self.event.id, self.inv.token, "qr", gate_id=self.gate.id)
        self.client.force_authenticate(self.staff)
        item = self.client.get(f"/api/v1/gate/events/{self.event.id}/manifest/").data["items"][0]
        self.assertIsNotNone(item["ci"])

    def test_unassigned_staff_cannot_download_the_list(self):
        self.client.force_authenticate(make_user(Role.GATE_STAFF, self.org))
        self.assertEqual(self.client.get(f"/api/v1/gate/events/{self.event.id}/manifest/").status_code, 403)

    def test_other_organisation_cannot_download_the_list(self):
        other_org, other_event, _, other_staff, _ = _setup()
        self.client.force_authenticate(other_staff)
        self.assertEqual(self.client.get(f"/api/v1/gate/events/{self.event.id}/manifest/").status_code, 403)

    def test_gate_events_include_my_gate(self):
        self.client.force_authenticate(self.staff)
        events = self.client.get("/api/v1/gate/events/").data
        self.assertEqual(events[0]["my_gate"], self.gate.id)
