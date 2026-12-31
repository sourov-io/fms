"""The money rules, kept apart from the web layer."""
import calendar
import datetime as dt

from django.db import transaction
from django.db.models import F, Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from .models import ACTIVE, CATEGORIES, Expense, Flat, OtherIncome, Payment, Slip


class RuleError(Exception):
    """A rule was broken. The message is shown to the person."""

    status = 400


class Forbidden(RuleError):
    status = 403


def month_start(day):
    return day.replace(day=1)


def add_months(month, n):
    index = month.year * 12 + month.month - 1 + n
    return dt.date(index // 12, index % 12 + 1, 1)


def month_range(month):
    return month, month.replace(day=calendar.monthrange(month.year, month.month)[1])


def slips_with_paid(queryset=None):
    queryset = Slip.objects.all() if queryset is None else queryset
    return queryset.annotate(
        paid=Coalesce(Sum("payments__amount", filter=Q(payments__cancelled_at__isnull=True)), 0)
    )


def outstanding_by_flat(before=None):
    """{flat_id: unpaid amount}, optionally only for months before a date."""
    slips = slips_with_paid(Slip.objects.filter(month__lt=before) if before else None)
    totals = {}
    for flat_id, amount, paid in slips.filter(paid__lt=F("amount")).values_list("flat_id", "amount", "paid"):
        totals[flat_id] = totals.get(flat_id, 0) + amount - paid
    return totals


@transaction.atomic
def make_slips(month):
    """Create the month's slip for every flat that does not have one yet."""
    have = set(Slip.objects.filter(month=month).values_list("flat_id", flat=True))
    new = [Slip(flat=f, month=month, amount=f.monthly_charge) for f in Flat.objects.all() if f.id not in have]
    Slip.objects.bulk_create(new, ignore_conflicts=True)
    return len(new)


@transaction.atomic
def record_payment(flat, amount, method, received_on, reference="", user=None):
    """Record money from a flat. It pays off the oldest unpaid month first."""
    # Lock the flat so that two people saving at once can't both pay the same slip.
    Flat.objects.select_for_update().get(pk=flat.pk)
    unpaid = [s for s in slips_with_paid(flat.slips.all()).order_by("month") if s.paid < s.amount]
    owed = sum(s.amount - s.paid for s in unpaid)
    if not owed:
        raise RuleError(f"Flat {flat.number} has nothing to pay.")
    if amount > owed:
        raise RuleError(f"Flat {flat.number} owes ৳{owed:,}. Enter that amount or less.")
    if received_on > timezone.localdate():
        raise RuleError("The payment date can't be in the future.")
    payments, left = [], amount
    for slip in unpaid:
        if not left:
            break
        part = min(left, slip.amount - slip.paid)
        payments.append(
            Payment.objects.create(
                slip=slip, amount=part, method=method, received_on=received_on, reference=reference, recorded_by=user
            )
        )
        left -= part
    return payments


def month_overview(month):
    start, end = month_range(month)
    slips = list(slips_with_paid(Slip.objects.filter(month=month)))
    due = [s for s in slips if s.paid < s.amount]
    by_method = {"bank": set(), "cash": set()}
    paid_ids = {s.id for s in slips} - {s.id for s in due}
    # A flat that finished paying is counted once, under its latest payment.
    seen = set()
    for slip_id, method in Payment.objects.filter(ACTIVE, slip__month=month).values_list("slip_id", "method"):
        if slip_id in paid_ids and slip_id not in seen:
            seen.add(slip_id)
            by_method[method].add(slip_id)

    service = Payment.objects.filter(ACTIVE, received_on__range=(start, end)).aggregate(t=Sum("amount"))["t"] or 0
    other = OtherIncome.objects.filter(date__range=(start, end)).aggregate(t=Sum("amount"))["t"] or 0
    spent = dict(
        Expense.objects.filter(date__range=(start, end)).order_by().values_list("category").annotate(t=Sum("amount"))
    )
    total_spent = sum(spent.values())
    return {
        "month": month.isoformat(),
        "charged": sum(s.amount for s in slips),
        "collected": sum(s.paid for s in slips),
        "flats": len(slips),
        "due_flats": len(due),
        "bank_flats": len(by_method["bank"]),
        "cash_flats": len(by_method["cash"]),
        "service_income": service,
        "other_income": other,
        "income": service + other,
        "expenses": total_spent,
        "balance": service + other - total_spent,
        "categories": [{"key": k, "label": label, "amount": spent.get(k, 0)} for k, label in CATEGORIES],
    }


def expense_history(month, months=6):
    first = add_months(month, 1 - months)
    rows = Expense.objects.filter(date__range=(first, month_range(month)[1])).values_list("category", "date", "amount")
    history = {k: {add_months(first, i): 0 for i in range(months)} for k, _ in CATEGORIES}
    for category, day, amount in rows:
        history[category][month_start(day)] += amount
    return {k: [{"month": m.isoformat(), "amount": a} for m, a in v.items()] for k, v in history.items()}
