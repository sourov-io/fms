import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.db.models import F
from django.utils import timezone

from .models import LoginCode, User
from .services import RuleError
from .sms import SMSError, send_sms


class TooSoon(RuleError):
    def __init__(self, message, wait):
        super().__init__(message)
        self.wait = wait


def _hash(phone, code):
    return hmac.new(settings.SECRET_KEY.encode(), f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def request_code(phone):
    """Send a code if the number is registered. The answer is the same either way."""
    now = timezone.now()
    recent = LoginCode.objects.filter(phone=phone, created_at__gt=now - timedelta(hours=1)).order_by("-created_at")
    latest = recent.first()
    if latest:
        wait = settings.OTP_RESEND_SECONDS - int((now - latest.created_at).total_seconds())
        if wait > 0:
            raise TooSoon(f"Wait {wait} seconds before asking for a new code.", wait)
    if recent.count() >= settings.OTP_MAX_PER_HOUR:
        raise TooSoon("Too many codes were requested. Try again in an hour.", 3600)

    LoginCode.objects.filter(created_at__lt=now - timedelta(days=1)).delete()
    code = f"{secrets.randbelow(1_000_000):06d}"
    row = LoginCode.objects.create(phone=phone, code_hash=_hash(phone, code))
    if not User.objects.filter(phone=phone, is_active=True).exists():
        return None
    try:
        send_sms(phone, f"{code} is your building login code. It works for 5 minutes. Don't share it.")
    except SMSError:
        row.delete()
        raise RuleError("The code could not be sent. Try again in a moment.")
    return code


def check_code(phone, code):
    """Return the user when the code is right, otherwise raise RuleError."""
    wrong = RuleError("That code is wrong or has expired. Check it, or ask for a new one.")
    oldest = timezone.now() - timedelta(seconds=settings.OTP_LIFETIME_SECONDS)
    row = LoginCode.objects.filter(phone=phone).order_by("-created_at", "-id").first()
    if not row or row.used or row.created_at < oldest:
        raise wrong
    # Count the attempt first, in one statement, so parallel guesses can't slip through.
    if not LoginCode.objects.filter(pk=row.pk, used=False, attempts__lt=settings.OTP_MAX_ATTEMPTS).update(
        attempts=F("attempts") + 1
    ):
        raise RuleError("Too many wrong tries. Ask for a new code.")
    if not hmac.compare_digest(row.code_hash, _hash(phone, code)):
        raise wrong
    if not LoginCode.objects.filter(pk=row.pk, used=False).update(used=True):
        raise wrong
    user = User.objects.filter(phone=phone, is_active=True).first()
    if not user:
        raise wrong
    return user
