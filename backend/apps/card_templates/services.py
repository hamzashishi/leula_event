from django.db import transaction

from apps.audit import services as audit
from apps.common.exceptions import DomainError
from apps.packages.services import get_active_assignment

from .models import CardDesign, MediaAsset
from .validators import qr_and_number

MAX_ASSET_BYTES = 8 * 1024 * 1024
MAX_ASSETS_PER_ORG = 200
MAX_DIMENSION = 6000
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def can_customize(event):
    a = get_active_assignment(event)
    return bool(a and a.package.allow_custom_design)


def check_invitation_ready(doc):
    has_qr, has_number = qr_and_number(doc)
    if not (has_qr and has_number):
        raise DomainError("missing_qr", "Every invitation must show a QR code and the invitation number. "
                                        "Add a QR code and the text {{invitation_number}} to the card.")


@transaction.atomic
def create_design(user, event, name, category, data):
    first = not event.card_designs.exists()
    primary = first and all(qr_and_number(data))
    design = CardDesign.objects.create(organization=event.organization, event=event, name=name,
                                       category=category, data=data, is_primary=primary, created_by=user)
    audit.log(user, "card.created", f"Created card design '{name}' for {event.title}", target=design,
              organization=event.organization)
    return design


@transaction.atomic
def set_primary(user, design):
    check_invitation_ready(design.data)
    CardDesign.objects.filter(event=design.event).exclude(pk=design.pk).update(is_primary=False)
    design.is_primary = True
    design.save(update_fields=["is_primary", "updated_at"])
    audit.log(user, "card.primary", f"'{design.name}' is now the invitation card for {design.event.title}",
              target=design, organization=design.organization)
    return design


@transaction.atomic
def delete_design(user, design):
    audit.log(user, "card.deleted", f"Deleted card design '{design.name}'", organization=design.organization)
    design.delete()


@transaction.atomic
def save_asset(user, event, kind, name, uploaded):
    org = event.organization
    package_ok = can_customize(event)
    if not package_ok:
        raise DomainError("package_limit", "This event's package does not include picture uploads.", 403)
    if MediaAsset.objects.filter(organization=org).count() >= MAX_ASSETS_PER_ORG:
        raise DomainError("library_full", f"The picture library is full ({MAX_ASSETS_PER_ORG}). Delete some pictures first.")
    if uploaded.size > MAX_ASSET_BYTES:
        raise DomainError("file_too_large", "The picture must be smaller than 8 MB.")
    img = getattr(uploaded, "image", None)
    if getattr(img, "format", None) not in ALLOWED_FORMATS:
        raise DomainError("bad_image", "Use a JPG, PNG or WEBP picture.")
    w, h = img.size
    if max(w, h) > MAX_DIMENSION:
        raise DomainError("image_too_big", f"The picture is larger than {MAX_DIMENSION}px. Resize it first.")
    return MediaAsset.objects.create(organization=org, event=event, kind=kind, name=(name or uploaded.name)[:120],
                                     image=uploaded, width=w, height=h, uploaded_by=user)
