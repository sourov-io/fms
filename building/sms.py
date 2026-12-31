"""Sending text messages.

To use a real SMS company, add a class here with a send(phone, text) method that
raises SMSError on failure, then set SMS_BACKEND=building.sms.YourClass.
"""
from django.conf import settings
from django.utils.module_loading import import_string


class SMSError(Exception):
    pass


class ConsoleSMS:
    """Prints messages in the terminal, or in the host's private logs, instead of sending them."""

    def send(self, phone, text):
        print(f"[SMS to {phone}] {text}", flush=True)


def send_sms(phone, text):
    if not settings.SMS_BACKEND:
        raise SMSError("No SMS company is connected.")
    import_string(settings.SMS_BACKEND)().send(phone, text)
