import datetime as dt
import json
from functools import wraps

from django.conf import settings
from django.contrib.auth import login, logout
from django.db import IntegrityError, transaction
from django.http import Http404, JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie

from . import otp, services
from .models import ACTIVE, CATEGORIES, METHODS, Building, Expense, Flat, OtherIncome, Payment, Pin, Slip, User
from .phones import normalize_phone
from .services import Forbidden, RuleError

MAX_AMOUNT = 100_000_000


# --- helpers ---------------------------------------------------------------

def endpoint(*methods, role=None, public=False):
    """Check the method and the login, read JSON, and turn RuleError into a 400."""

    def decorate(view):
        # Private answers must never be kept by Vercel or a browser.
        @never_cache
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            if request.method not in methods:
                return JsonResponse({"error": "Not allowed."}, status=405)
            if not public:
                if not request.user.is_authenticated:
                    return JsonResponse({"error": "Log in first."}, status=401)
                if role == User.COMMITTEE and not request.user.is_committee:
                    return JsonResponse({"error": "Only the building committee can do this."}, status=403)
            request.json = {}
            if request.method in ("POST", "PUT", "PATCH"):
                try:
                    request.json = json.loads(request.body or b"{}")
                except ValueError:
                    request.json = None
                if not isinstance(request.json, dict):
                    return JsonResponse({"error": "The request could not be read."}, status=400)
            try:
                return JsonResponse(view(request, *args, **kwargs) or {"ok": True})
            except otp.TooSoon as e:
                return JsonResponse({"error": str(e), "wait": e.wait}, status=429)
            except RuleError as e:
                return JsonResponse({"error": str(e)}, status=e.status)
            except Http404:
                return JsonResponse({"error": "That was not found. It may already be gone."}, status=404)

        return wrapped

    return decorate


def committee(*methods):
    return endpoint(*methods, role=User.COMMITTEE)


def read_month(request):
    raw = request.GET.get("month")
    if not raw:
        # The first week is spent finishing last month, so open there.
        today = timezone.localdate()
        month = services.month_start(today)
        return services.add_months(month, -1) if today.day <= 7 else month
    try:
        month = dt.date.fromisoformat(f"{raw}-01")
    except ValueError:
        raise RuleError("Choose a valid month.")
    if not 2000 <= month.year <= 2100:
        raise RuleError("Choose a valid month.")
    return month


def read_amount(data, key="amount"):
    value = data.get(key)
    if isinstance(value, str) and value.strip().isascii() and value.strip().isdigit():
        value = int(value)
    if isinstance(value, bool) or not isinstance(value, int) or not 0 < value <= MAX_AMOUNT:
        raise RuleError("Enter the amount in whole taka.")
    return value


def read_date(data, key):
    try:
        day = dt.date.fromisoformat(data.get(key) or "")
    except (TypeError, ValueError):
        raise RuleError("Choose a valid date.")
    if day > timezone.localdate():
        raise RuleError("The date can't be in the future.")
    if day.year < 2000:
        raise RuleError("Choose a valid date.")
    return day


def read_text(data, key, limit, label=None):
    value = data.get(key) or ""
    if not isinstance(value, str):
        raise RuleError("The request could not be read.")
    value = value.strip()
    if label and not value:
        raise RuleError(f"Enter {label}.")
    if len(value) > limit:
        raise RuleError(f"Use {limit} characters or fewer.")
    return value


def read_choice(data, key, choices, message):
    value = data.get(key)
    if value not in [c[0] for c in choices]:
        raise RuleError(message)
    return value


def can_see_unpaid(user):
    return user.is_committee or Building.get().owners_see_unpaid_flats


def user_json(user):
    return {
        "name": user.name,
        "phone": user.phone,
        "role": user.role,
        "flat": user.flat.number if user.flat else None,
        "sees_unpaid": can_see_unpaid(user),
    }


def building_json():
    b = Building.get()
    flats = Flat.objects.count()
    return {
        "name": b.name,
        "how_to_pay": b.how_to_pay,
        "owners_see_unpaid_flats": b.owners_see_unpaid_flats,
        "flats": flats,
    }


def payment_json(p):
    return {
        "id": p.id,
        "flat": p.slip.flat.number,
        "for_month": p.slip.month.isoformat(),
        "amount": p.amount,
        "method": p.method,
        "received_on": p.received_on.isoformat(),
        "reference": p.reference,
    }


def entry_json(e):
    data = {"id": e.id, "title": e.title, "amount": e.amount, "date": e.date.isoformat(), "note": e.note}
    if isinstance(e, Expense):
        data["category"] = e.category
    return data


# --- login -----------------------------------------------------------------

@ensure_csrf_cookie
@endpoint("GET", public=True)
def session(request):
    return {
        "user": user_json(request.user) if request.user.is_authenticated else None,
        "building": building_json() if request.user.is_authenticated else None,
        "today": timezone.localdate().isoformat(),
    }


def read_phone(data):
    phone = normalize_phone(data.get("phone"))
    if not phone:
        raise RuleError("Enter an 11-digit mobile number, like 01712 345678.")
    return phone


@endpoint("POST", public=True)
def auth_request(request):
    phone = read_phone(request.json)
    code = otp.request_code(phone)
    answer = {"phone": phone, "wait": settings.OTP_RESEND_SECONDS}
    if settings.OTP_SHOW_CODE and code:
        answer["test_code"] = code
    return answer


@endpoint("POST", public=True)
def auth_verify(request):
    user = otp.check_code(read_phone(request.json), str(request.json.get("code", "")))
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return {"user": user_json(user), "building": building_json()}


@endpoint("POST")
def auth_logout(request):
    logout(request)


# --- reading ---------------------------------------------------------------

@endpoint("GET")
def overview(request):
    month = read_month(request)
    data = services.month_overview(month)
    data["history"] = services.expense_history(month)
    if request.user.is_committee:
        recent = Payment.objects.filter(ACTIVE).select_related("slip__flat")[:6]
        data["recent"] = [payment_json(p) for p in recent]
    return data


@endpoint("GET")
def flats(request):
    if not can_see_unpaid(request.user):
        raise Forbidden("Only the building committee can see this list.")
    month = read_month(request)
    slips = {s.flat_id: s for s in services.slips_with_paid(Slip.objects.filter(month=month))}
    owed = services.outstanding_by_flat()
    private = request.user.is_committee
    phones = {}
    if private:
        for u in User.objects.filter(role=User.OWNER, flat__isnull=False, is_active=True).order_by("id"):
            phones.setdefault(u.flat_id, u.phone)
    rows = []
    for f in Flat.objects.all():
        slip = slips.get(f.id)
        row = {
            "number": f.number,
            "floor": f.floor,
            "unit": f.unit,
            "status": "none" if not slip else "paid" if slip.paid >= slip.amount else "due",
            "due": slip.amount - slip.paid if slip else 0,
        }
        if private:
            row |= {
                "owed": owed.get(f.id, 0),
                "owner_name": f.owner_name,
                "phone": phones.get(f.id, ""),
                "monthly_charge": f.monthly_charge,
            }
        rows.append(row)
    return {"month": month.isoformat(), "flats": rows}


@endpoint("GET", "PATCH")
def flat_detail(request, number):
    user = request.user
    if not user.is_committee and (not user.flat or user.flat.number != number):
        raise Forbidden("You can only open your own flat.")
    flat = Flat.objects.filter(number=number).first()
    if not flat:
        raise RuleError("There is no flat with that number.")
    if request.method == "PATCH":
        if not user.is_committee:
            raise Forbidden("Only the building committee can change a flat.")
        update_flat(flat, request.json)
    all_slips = list(services.slips_with_paid(flat.slips.all()).order_by("-month"))
    paid = Payment.objects.filter(ACTIVE, slip__flat=flat).select_related("slip__flat")
    methods = {}
    for p in paid:
        methods.setdefault(p.slip_id, []).append(p.method)
    owner = flat.users.filter(role=User.OWNER, is_active=True).order_by("id").first()
    return {
        "number": flat.number,
        "floor": flat.floor,
        "monthly_charge": flat.monthly_charge,
        "owner_name": flat.owner_name,
        "phone": owner.phone if owner else "",
        "owed": sum(s.amount - s.paid for s in all_slips),
        "months": [
            {"month": s.month.isoformat(), "amount": s.amount, "paid": s.paid, "methods": sorted(set(methods.get(s.id, [])))}
            for s in all_slips
        ],
        "payments": [payment_json(p) for p in paid[:24]],
    }


@transaction.atomic
def update_flat(flat, data):
    if "monthly_charge" in data:
        flat.monthly_charge = read_amount(data, "monthly_charge")
    if "owner_name" in data:
        flat.owner_name = read_text(data, "owner_name", 100)
    flat.save()
    if "phone" in data:
        owners = flat.users.filter(role=User.OWNER)
        if not str(data["phone"] or "").strip():
            owners.update(is_active=False)
        else:
            phone = read_phone(data)
            existing = User.objects.filter(phone=phone).first()
            if existing and existing.is_committee:
                if existing.flat_id not in (None, flat.id):
                    raise RuleError("That number belongs to a committee member in another flat.")
                raise RuleError("That number already logs in as a committee member.")
            if existing and existing.flat_id and existing.flat_id != flat.id and existing.is_active:
                raise RuleError(f"That number already belongs to flat {existing.flat.number}.")
            # The old number must stop working when the flat changes hands.
            owners.exclude(phone=phone).update(is_active=False)
            if existing:
                existing.flat, existing.is_active = flat, True
                existing.save()
            else:
                User.objects.create_user(phone, flat=flat, role=User.OWNER)
    flat.users.filter(role=User.OWNER).update(name=flat.owner_name)


# --- payments --------------------------------------------------------------

@committee("POST")
def payments(request):
    data = request.json
    flat = Flat.objects.filter(number=data.get("flat")).first()
    if not flat:
        raise RuleError("Choose a flat.")
    made = services.record_payment(
        flat,
        read_amount(data),
        read_choice(data, "method", METHODS, "Choose bank transfer or cash."),
        read_date(data, "received_on"),
        read_text(data, "reference", 100),
        request.user,
    )
    return {"payments": [payment_json(p) for p in made]}


@committee("DELETE")
def payment_detail(request, pk):
    updated = Payment.objects.filter(ACTIVE, pk=pk).update(cancelled_at=timezone.now(), cancelled_by=request.user)
    if not updated:
        raise RuleError("That payment was already cancelled.")


# --- expenses and other income ---------------------------------------------

def list_or_add(request, model, extra=dict):
    if request.method == "POST":
        if not request.user.is_committee:
            raise Forbidden("Only the building committee can add this.")
        data = request.json
        entry = model.objects.create(
            title=read_text(data, "title", 120, "what this was for"),
            amount=read_amount(data),
            date=read_date(data, "date"),
            note=read_text(data, "note", 300),
            recorded_by=request.user,
            **extra(),
        )
        return {"entry": entry_json(entry)}
    month = read_month(request)
    rows = model.objects.filter(date__range=services.month_range(month))
    return {"month": month.isoformat(), "entries": [entry_json(e) for e in rows]}


@endpoint("GET", "POST")
def expenses(request):
    return list_or_add(
        request, Expense, lambda: {"category": read_choice(request.json, "category", CATEGORIES, "Choose a category.")}
    )


@endpoint("GET", "POST")
def other_income(request):
    return list_or_add(request, OtherIncome)


@committee("DELETE")
def expense_detail(request, pk):
    get_object_or_404(Expense, pk=pk).delete()


@committee("DELETE")
def other_income_detail(request, pk):
    get_object_or_404(OtherIncome, pk=pk).delete()


# --- slips -----------------------------------------------------------------

@endpoint("GET", "POST")
def slips(request):
    if request.method == "POST":
        if not request.user.is_committee:
            raise Forbidden("Only the building committee can make slips.")
        month = read_slip_month(request.json.get("month"))
        return {"created": services.make_slips(month)}
    month = read_month(request) if request.GET.get("month") else services.month_start(timezone.localdate())
    rows = Slip.objects.filter(month=month).select_related("flat").order_by("flat__floor", "flat__unit")
    if not request.user.is_committee:
        rows = rows.filter(flat=request.user.flat) if request.user.flat else rows.none()
    earlier = services.outstanding_by_flat(before=month)
    return {
        "month": month.isoformat(),
        "slips": [
            {
                "no": f"{month:%y%m}-{s.id:04d}",
                "flat": s.flat.number,
                "owner_name": s.flat.owner_name,
                "amount": s.amount,
                "paid": s.paid,
                "previous": earlier.get(s.flat_id, 0),
                "total": s.amount - s.paid + earlier.get(s.flat_id, 0),
            }
            for s in services.slips_with_paid(rows)
        ],
    }


def read_slip_month(raw):
    try:
        month = dt.date.fromisoformat(f"{raw}-01")
    except ValueError:
        raise RuleError("Choose a valid month.")
    now = services.month_start(timezone.localdate())
    if not services.add_months(now, -12) <= month <= services.add_months(now, 1):
        raise RuleError("Slips can be made up to one month ahead.")
    return month


# --- pins ------------------------------------------------------------------

def allowed_pins(user):
    keys = [k for k, _ in CATEGORIES] + ["balance"]
    if can_see_unpaid(user):
        keys.append("unpaid")
    if user.flat:
        keys.append("my-dues")
    return keys


@endpoint("GET", "PUT")
def pins(request):
    user = request.user
    allowed = allowed_pins(user)
    if request.method == "PUT":
        keys = request.json.get("pins")
        if not isinstance(keys, list) or not all(isinstance(k, str) for k in keys):
            raise RuleError("The pins could not be read.")
        if len(set(keys)) != len(keys) or not set(keys) <= set(allowed):
            raise RuleError("One of those items can't be pinned.")
        try:
            with transaction.atomic():
                user.pins.all().delete()
                Pin.objects.bulk_create([Pin(user=user, key=k, position=i) for i, k in enumerate(keys)])
        except IntegrityError:
            raise RuleError("Your pins changed somewhere else. Try again.")
    return {"pins": [p.key for p in user.pins.all() if p.key in allowed], "available": allowed}


# --- building settings ------------------------------------------------------

@committee("PATCH")
def building(request):
    data, b = request.json, Building.get()
    with transaction.atomic():
        if "name" in data:
            b.name = read_text(data, "name", 100, "the building's name")
        if "how_to_pay" in data:
            b.how_to_pay = read_text(data, "how_to_pay", 600)
        if "owners_see_unpaid_flats" in data:
            b.owners_see_unpaid_flats = data["owners_see_unpaid_flats"] is True
        b.save()
        if data.get("charge_for_all"):
            Flat.objects.update(monthly_charge=read_amount(data, "charge_for_all"))
    return {"building": building_json()}
