import tempfile
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from apps.accounts.models import Role
from apps.card_templates.models import CardDesign, MediaAsset
from apps.common.testing import make_event, make_org, make_user

TMP_MEDIA = tempfile.mkdtemp()


def el(i, **kw):
    base = {"id": i, "type": "text", "x": 10, "y": 10, "w": 200, "h": 40, "rotation": 0, "opacity": 1,
            "text": "Hello", "fontFamily": "Montserrat", "fontSize": 20, "fontWeight": 700, "italic": False,
            "color": "#112233", "align": "center", "lineHeight": 1.2, "letterSpacing": 0, "uppercase": False}
    base.update(kw)
    return base


def doc(with_qr=True, extra=None):
    elements = [el("t1")]
    if with_qr:
        elements += [{"id": "q1", "type": "qr", "x": 10, "y": 800, "w": 96, "h": 96, "rotation": 0, "opacity": 1,
                      "fg": "#000000", "bg": "#ffffff"},
                     el("n1", text="No. {{invitation_number}}", y=900)]
    elements += extra or []
    return {"version": 1, "width": 600, "height": 960,
            "sides": {"front": {"background": {"color": "#ffffff"}, "elements": elements},
                      "back": {"background": {"color": "#eeeeee"}, "elements": []}}}


def png(name="p.png", size=(40, 40)):
    buf = BytesIO()
    Image.new("RGB", size, (200, 50, 80)).save(buf, "PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(MEDIA_ROOT=TMP_MEDIA)
class CardEditorApiTests(APITestCase):
    def setUp(self):
        self.org = make_org()
        self.admin = make_user(Role.ORG_ADMIN, self.org)
        self.event = make_event(self.org, allow_custom_design=True)
        self.client.force_authenticate(self.admin)

    def _create(self, data=None, name="My card", event=None):
        return self.client.post("/api/v1/cards/", {"event": (event or self.event).id, "name": name,
                                                   "category": "wedding", "data": data or doc()}, format="json")

    def test_create_open_edit_and_list(self):
        r = self._create()
        self.assertEqual(r.status_code, 201)
        self.assertTrue(CardDesign.objects.get(pk=r.data["id"]).is_primary)  # first valid design becomes primary
        opened = self.client.get(f"/api/v1/cards/{r.data['id']}/").data
        self.assertEqual(opened["data"]["sides"]["front"]["elements"][0]["text"], "Hello")
        d = doc(extra=[el("t2", text="Added later")])
        self.assertEqual(self.client.put(f"/api/v1/cards/{r.data['id']}/", {"event": self.event.id, "name": "Renamed",
                         "category": "wedding", "data": d}, format="json").status_code, 200)
        listing = self.client.get(f"/api/v1/cards/?event={self.event.id}").data
        self.assertEqual([c["name"] for c in listing], ["Renamed"])
        self.assertNotIn("data", listing[0])  # list stays light

    def test_unknown_keys_dropped_and_bad_values_rejected(self):
        d = doc(extra=[el("t3", evil="<script>", color="#fff")])
        self.assertEqual(self._create(d).status_code, 201)
        saved = CardDesign.objects.get().data["sides"]["front"]["elements"][-1]
        self.assertNotIn("evil", saved)
        self.assertEqual(self._create(doc(extra=[el("t4", color="red; background:url(x)")]), "bad").status_code, 400)
        self.assertEqual(self._create(doc(extra=[el("t5", fontFamily="x;}body{display:none")]), "bad2").status_code, 400)
        self.assertEqual(self._create(doc(extra=[{"id": "z", "type": "script", "x": 0, "y": 0, "w": 1, "h": 1}]), "bad3").status_code, 400)

    def test_pictures_must_come_from_our_own_storage(self):
        ext = {"id": "i1", "type": "image", "x": 0, "y": 0, "w": 100, "h": 100, "src": "https://evil.example/track.png"}
        self.assertEqual(self._create(doc(extra=[ext])).status_code, 400)
        ok = dict(ext, id="i2", src="http://testserver/media/assets/photo.png")
        self.assertEqual(self._create(doc(extra=[ok]), "ok").status_code, 201)

    def test_too_many_elements_rejected(self):
        many = [el(f"e{i}") for i in range(160)]
        self.assertEqual(self._create(doc(extra=many)).status_code, 400)

    def test_primary_design_needs_qr_and_number(self):
        r = self._create(doc(with_qr=False), "no qr")
        self.assertFalse(CardDesign.objects.get(pk=r.data["id"]).is_primary)
        bad = self.client.post(f"/api/v1/cards/{r.data['id']}/primary/")
        self.assertEqual((bad.status_code, bad.data["error"]["code"]), (400, "missing_qr"))
        good = self._create(doc(), "with qr").data["id"]
        self.assertEqual(self.client.post(f"/api/v1/cards/{good}/primary/").status_code, 200)
        self.assertEqual(CardDesign.objects.filter(event=self.event, is_primary=True).count(), 1)

    def test_other_organisation_cannot_touch_my_designs(self):
        cid = self._create().data["id"]
        self.client.force_authenticate(make_user(Role.ORG_ADMIN, make_org("Other")))
        self.assertEqual(self.client.get(f"/api/v1/cards/{cid}/").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/v1/cards/{cid}/").status_code, 404)
        self.assertEqual(self._create().status_code, 400)  # cannot attach a design to my event

    def test_gate_staff_cannot_use_the_editor(self):
        self.client.force_authenticate(make_user(Role.GATE_STAFF, self.org))
        self.assertEqual(self.client.get("/api/v1/cards/").status_code, 403)

    def test_save_template_and_reuse_only_inside_my_organisation(self):
        r = self.client.post("/api/v1/card-templates/", {"name": "My wedding", "category": "wedding", "data": doc()}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(self.client.get("/api/v1/card-templates/").data), 1)
        self.client.force_authenticate(make_user(Role.ORG_ADMIN, make_org("Other")))
        self.assertEqual(self.client.get("/api/v1/card-templates/").data, [])
        self.assertEqual(self.client.delete(f"/api/v1/card-templates/{r.data['id']}/").status_code, 404)

    def test_upload_library_replace_and_delete(self):
        r = self.client.post("/api/v1/design-assets/", {"event": self.event.id, "kind": "photo", "file": png()}, format="multipart")
        self.assertEqual(r.status_code, 201)
        self.assertIn("/media/assets/", r.data["url"])
        self.assertEqual((r.data["width"], r.data["height"]), (40, 40))
        self.assertEqual(len(self.client.get("/api/v1/design-assets/").data), 1)
        self.assertEqual(self.client.delete(f"/api/v1/design-assets/{r.data['id']}/").status_code, 204)
        self.assertEqual(MediaAsset.objects.count(), 0)

    def test_bad_uploads_are_rejected(self):
        bad = SimpleUploadedFile("evil.png", b"<script>alert(1)</script>", content_type="image/png")
        r = self.client.post("/api/v1/design-assets/", {"event": self.event.id, "file": bad}, format="multipart")
        self.assertEqual(r.status_code, 400)
        basic = make_event(self.org, "Basic", allow_custom_design=False)
        r = self.client.post("/api/v1/design-assets/", {"event": basic.id, "file": png()}, format="multipart")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(MediaAsset.objects.count(), 0)

    def test_library_is_private_to_the_organisation(self):
        self.client.post("/api/v1/design-assets/", {"event": self.event.id, "file": png()}, format="multipart")
        self.client.force_authenticate(make_user(Role.ORG_ADMIN, make_org("Other")))
        self.assertEqual(self.client.get("/api/v1/design-assets/").data, [])
