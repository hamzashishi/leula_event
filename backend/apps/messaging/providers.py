"""SMS provider interface. Real gateways are added in the messaging phase."""
import logging

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)


class ConsoleSMSBackend:
    """Development backend: prints the SMS instead of sending it."""

    def send(self, phone, text):
        logger.warning("SMS to %s: %s", phone, text)
        return True


def send_sms(phone, text):
    backend = import_string(settings.SMS_BACKEND)()
    return backend.send(phone, text)
