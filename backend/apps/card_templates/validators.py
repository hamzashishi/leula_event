"""Strict whitelist validation of the card JSON. Unknown keys are dropped, bad values are rejected."""
import json
import re
from urllib.parse import urlparse

from django.conf import settings

from apps.common.exceptions import DomainError

COLOUR = re.compile(r"^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|transparent|none)$")
FONT = re.compile(r"^[A-Za-z0-9 ,'\-]{1,100}$")
SLUG = re.compile(r"^[a-z0-9_]{1,30}$")
MAX_ELEMENTS = 150
MAX_BYTES = 400_000


def _fail(msg):
    raise DomainError("bad_design", msg)


def num(lo, hi):
    return lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and lo <= v <= hi


def string(n):
    return lambda v: isinstance(v, str) and len(v) <= n


def enum(*opts):
    return lambda v: v in opts and not isinstance(v, bool)


boolean = lambda v: isinstance(v, bool)  # noqa: E731
colour = lambda v: isinstance(v, str) and bool(COLOUR.match(v))  # noqa: E731
colour_or_empty = lambda v: v == "" or colour(v)  # noqa: E731
font = lambda v: isinstance(v, str) and bool(FONT.match(v))  # noqa: E731
slug = lambda v: isinstance(v, str) and bool(SLUG.match(v))  # noqa: E731


def media_src(v):
    """Pictures may only come from this site's own media storage, never from an outside address."""
    if v == "":
        return True
    if not isinstance(v, str) or len(v) > 500:
        return False
    return urlparse(v).path.startswith(settings.MEDIA_URL) and ".." not in v


COMMON = {"id": string(40), "type": enum("text", "image", "shape", "deco", "qr"), "x": num(-3000, 3000),
          "y": num(-3000, 3000), "w": num(1, 4000), "h": num(1, 4000), "rotation": num(-720, 720),
          "opacity": num(0, 1), "locked": boolean, "hidden": boolean, "name": string(60)}
BY_TYPE = {
    "text": {"text": string(3000), "fontFamily": font, "fontSize": num(4, 500), "fontWeight": enum(400, 500, 600, 700, 800, 900),
             "italic": boolean, "color": colour, "align": enum("left", "center", "right", "justify"),
             "lineHeight": num(0.5, 4), "letterSpacing": num(-10, 60), "uppercase": boolean,
             "shadowColor": colour_or_empty, "shadowBlur": num(0, 60)},
    "image": {"src": media_src, "fit": enum("cover", "contain"), "radius": num(0, 5000), "borderWidth": num(0, 80),
              "borderColor": colour, "placeholder": string(60)},
    "shape": {"shape": enum("rect", "ellipse", "line", "heart", "diamond", "frame"), "fill": colour,
              "gradientTo": colour_or_empty, "gradientAngle": num(0, 360), "stroke": colour,
              "strokeWidth": num(0, 80), "radius": num(0, 2000)},
    "deco": {"deco": slug, "color": colour, "color2": colour, "flipX": boolean, "flipY": boolean},
    "qr": {"fg": colour, "bg": colour},
}
BACKGROUND = {"color": colour, "gradientTo": colour_or_empty, "gradientAngle": num(0, 360), "image": media_src,
              "imageFit": enum("cover", "contain"), "pattern": enum("", "damask", "dots", "lines"),
              "patternColor": colour, "patternOpacity": num(0, 1)}


def _clean(obj, schema, label):
    if not isinstance(obj, dict):
        _fail(f"{label} must be an object.")
    out = {}
    for key, value in obj.items():
        check = schema.get(key)
        if check is None:
            continue  # unknown keys are dropped
        if not check(value):
            _fail(f"{label}: invalid value for '{key}'.")
        out[key] = value
    return out


def clean_element(el):
    if not isinstance(el, dict) or el.get("type") not in BY_TYPE:
        _fail("Every element needs a valid type.")
    out = _clean(el, {**COMMON, **BY_TYPE[el["type"]]}, f"Element {el.get('id', '?')}")
    for key in ("id", "type", "x", "y", "w", "h"):
        if key not in out:
            _fail(f"Element is missing '{key}'.")
    return out


def clean_side(side):
    if not isinstance(side, dict):
        _fail("A card side must be an object.")
    elements = side.get("elements", [])
    if not isinstance(elements, list) or len(elements) > MAX_ELEMENTS:
        _fail(f"A side can have at most {MAX_ELEMENTS} elements.")
    ids = set()
    cleaned = []
    for el in elements:
        c = clean_element(el)
        if c["id"] in ids:
            _fail("Element ids must be unique.")
        ids.add(c["id"])
        cleaned.append(c)
    return {"background": _clean(side.get("background", {}), BACKGROUND, "Background"), "elements": cleaned}


def clean_doc(doc):
    if not isinstance(doc, dict):
        _fail("The design must be an object.")
    if len(json.dumps(doc)) > MAX_BYTES:
        _fail("The design is too large.")
    w, h = doc.get("width"), doc.get("height")
    if not (num(200, 2000)(w) and num(200, 3000)(h)):
        _fail("Card width and height are not valid.")
    sides = doc.get("sides")
    if not isinstance(sides, dict) or "front" not in sides:
        _fail("The design needs a front side.")
    return {"version": 1, "width": int(w), "height": int(h),
            "sides": {"front": clean_side(sides["front"]), "back": clean_side(sides.get("back", {"elements": []}))}}


def qr_and_number(doc):
    """Returns (has_qr, has_invitation_number) across both sides."""
    elements = [e for s in doc["sides"].values() for e in s["elements"]]
    return (any(e["type"] == "qr" for e in elements),
            any(e["type"] == "text" and "{{invitation_number}}" in e.get("text", "") for e in elements))
