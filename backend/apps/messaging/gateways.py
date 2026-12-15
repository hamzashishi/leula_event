import base64
import json
import logging
from urllib import error, request

from django.conf import settings

logger = logging.getLogger(__name__)


def digits(phone):
    n = "".join(c for c in phone if c.isdigit())
    return "255" + n[1:] if n.startswith("0") else n


def post_json(url, payload, auth):
    req = request.Request(url, data=json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json", "Authorization": auth})
    try:
        with request.urlopen(req, timeout=20) as response:
            return json.load(response)
    except error.HTTPError as e:
        logger.warning("Gateway error %s: %s", e.code, e.read().decode(errors="replace"))
    except (error.URLError, TimeoutError, ValueError) as e:
        logger.warning("Gateway unreachable or bad reply: %s", e)
    return None


class BeemSMSBackend:
    def send(self, phone, text):
        key = f"{settings.BEEM_API_KEY}:{settings.BEEM_SECRET_KEY}".encode()
        data = post_json("https://apisms.beem.africa/v1/send", {
            "source_addr": settings.BEEM_SENDER_ID, "encoding": 0, "schedule_time": "", "message": text,
            "recipients": [{"recipient_id": 1, "dest_addr": digits(phone)}],
        }, "Basic " + base64.b64encode(key).decode())
        ok = bool(data and data.get("successful") and data.get("valid"))
        if data and not ok:
            logger.warning("Beem rejected the SMS: %s", data)
        return ok


def send_whatsapp(phone, template, language="en_US", values=()):
    message = {"name": template, "language": {"code": language}}
    if values:
        message["components"] = [{"type": "body", "parameters": [{"type": "text", "text": v} for v in values]}]
    url = f"https://graph.facebook.com/v23.0/{settings.WHATSAPP_PHONE_ID}/messages"
    data = post_json(url, {"messaging_product": "whatsapp", "to": digits(phone), "type": "template",
                           "template": message}, "Bearer " + settings.WHATSAPP_TOKEN)
    return bool(data and data.get("messages"))


class MamboSMSBackend:
    def send(self, phone, text):
        data = post_json("https://mambosms.co.tz/api/v1/sms/single",
                         {"sender_id": settings.MAMBOSMS_SENDER_ID, "mobile": digits(phone), "message": text},
                         "Bearer " + settings.MAMBOSMS_TOKEN)
        if data and not data.get("success"):
            logger.warning("MamboSMS rejected the SMS: %s", data)
        return bool(data and data.get("success"))
