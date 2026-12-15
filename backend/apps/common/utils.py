import re

from django.conf import settings


def normalize_phone(raw):
    """'0713 000 111' -> '+255713000111'. Returns '' for empty input."""
    if not raw:
        return ""
    value = re.sub(r"[\s\-().]", "", str(raw))
    if value.startswith("+"):
        return value
    if value.startswith("00"):
        return "+" + value[2:]
    cc = settings.DEFAULT_COUNTRY_CODE
    if value.startswith("0"):
        return cc + value[1:]
    if value.startswith(cc.lstrip("+")):
        return "+" + value
    return cc + value
