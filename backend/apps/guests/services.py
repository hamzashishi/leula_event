import csv
import io

from django.db import transaction

from apps.common.exceptions import DomainError
from apps.common.utils import normalize_phone
from apps.packages.services import ensure_can_add_guests

from .models import Guest, GuestCategory

MAX_ROWS = 5000
_CATEGORIES = {c.value: c.value for c in GuestCategory} | {c.label.lower(): c.value for c in GuestCategory}
_HEADERS = {"name": "full_name", "full name": "full_name", "full_name": "full_name", "phone": "phone",
            "phone number": "phone", "email": "email", "category": "category", "gender": "gender"}


def _read_rows(uploaded):
    name = (uploaded.name or "").lower()
    if name.endswith(".csv"):
        text = io.TextIOWrapper(uploaded.file, encoding="utf-8-sig", newline="")
        rows = list(csv.reader(text))
    elif name.endswith(".xlsx"):
        from openpyxl import load_workbook
        wb = load_workbook(uploaded.file, read_only=True, data_only=True)
        rows = [["" if c is None else str(c) for c in r] for r in wb.active.iter_rows(values_only=True)]
    else:
        raise DomainError("bad_file", "Upload a .csv or .xlsx file.")
    if len(rows) < 2:
        raise DomainError("empty_file", "The file has no guest rows.")
    if len(rows) - 1 > MAX_ROWS:
        raise DomainError("too_many_rows", f"A file can have at most {MAX_ROWS} guests.")
    return rows


def import_guests(event, uploaded):
    """Validate, skip duplicates, then create all valid guests in one transaction."""
    rows = _read_rows(uploaded)
    header = [_HEADERS.get(str(h).strip().lower()) for h in rows[0]]
    if "full_name" not in header:
        raise DomainError("missing_name", "The file needs a 'name' column.")
    existing = set(event.guests.exclude(phone__isnull=True).values_list("phone", flat=True))
    seen, valid, duplicates, errors = set(), [], [], []
    for number, raw in enumerate(rows[1:], start=2):
        rec = {k: (str(raw[i]).strip() if i < len(raw) and raw[i] is not None else "")
               for i, k in enumerate(header) if k}
        if not rec.get("full_name"):
            errors.append({"row": number, "error": "Name is missing."})
            continue
        phone = normalize_phone(rec.get("phone", "")) or None
        if phone and (len(phone) < 9 or not phone[1:].isdigit()):
            errors.append({"row": number, "error": "Phone number is not valid."})
            continue
        if phone and (phone in existing or phone in seen):
            duplicates.append({"row": number, "phone": phone})
            continue
        if phone:
            seen.add(phone)
        valid.append(Guest(event=event, full_name=rec["full_name"][:160], phone=phone,
                           email=rec.get("email", "")[:254], gender=rec.get("gender", "")[:10],
                           category=_CATEGORIES.get(rec.get("category", "").lower(), GuestCategory.GENERAL)))
    with transaction.atomic():
        type(event).objects.select_for_update().get(pk=event.pk)  # serialise limit checks per event
        ensure_can_add_guests(event, len(valid))
        Guest.objects.bulk_create(valid)
    return {"created": len(valid), "duplicates": duplicates, "errors": errors}
