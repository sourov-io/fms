from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q

from .phones import normalize_phone


class UserManager(BaseUserManager):
    def create_user(self, phone, password=None, **extra):
        user = self.model(phone=phone, **extra)
        user.set_password(password) if password else user.set_unusable_password()
        user.save()
        return user

    def create_superuser(self, phone, password=None, **extra):
        return self.create_user(phone, password, role=User.COMMITTEE, is_staff=True, is_superuser=True, **extra)

    def get_by_natural_key(self, phone):
        # Lets 01712345678 work on the admin login page, where numbers are not normalized.
        try:
            return super().get_by_natural_key(phone)
        except self.model.DoesNotExist:
            return super().get_by_natural_key(self.model.normalize_username(phone))


class User(AbstractBaseUser, PermissionsMixin):
    COMMITTEE, OWNER = "committee", "owner"

    phone = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=100, blank=True)
    role = models.CharField(max_length=10, choices=[(COMMITTEE, "Committee"), (OWNER, "Flat owner")], default=OWNER)
    flat = models.ForeignKey("Flat", null=True, blank=True, on_delete=models.SET_NULL, related_name="users")
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)

    objects = UserManager()
    USERNAME_FIELD = "phone"

    @classmethod
    def normalize_username(cls, phone):
        return normalize_phone(phone) or phone

    def save(self, *args, **kwargs):
        # Login looks numbers up as +8801XXXXXXXXX, so they must always be stored that way.
        self.phone = self.normalize_username(self.phone)
        super().save(*args, **kwargs)

    @property
    def is_committee(self):
        return self.role == self.COMMITTEE

    def __str__(self):
        return self.name or self.phone


class LoginCode(models.Model):
    phone = models.CharField(max_length=20, db_index=True)
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)


class Building(models.Model):
    """One row holding the building's settings."""

    name = models.CharField(max_length=100, default="Our building")
    how_to_pay = models.TextField(
        blank=True, default="Bank transfer to the building account, or cash to the building office."
    )
    owners_see_unpaid_flats = models.BooleanField(default=False)

    @classmethod
    def get(cls):
        return cls.objects.get_or_create(pk=1)[0]


class Flat(models.Model):
    number = models.CharField(max_length=10, unique=True)
    floor = models.PositiveSmallIntegerField()
    unit = models.CharField(max_length=5)
    monthly_charge = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    owner_name = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["floor", "unit"]

    def __str__(self):
        return self.number


class Slip(models.Model):
    """What one flat owes for one month. The amount is fixed when the slip is made."""

    flat = models.ForeignKey(Flat, on_delete=models.PROTECT, related_name="slips")
    month = models.DateField(help_text="First day of the month")
    amount = models.PositiveIntegerField()

    class Meta:
        ordering = ["month", "flat__floor", "flat__unit"]
        constraints = [models.UniqueConstraint(fields=["flat", "month"], name="one_slip_per_flat_per_month")]


METHODS = [("bank", "Bank transfer"), ("cash", "Cash")]


class Payment(models.Model):
    slip = models.ForeignKey(Slip, on_delete=models.PROTECT, related_name="payments")
    amount = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    method = models.CharField(max_length=4, choices=METHODS)
    received_on = models.DateField(db_index=True)
    reference = models.CharField(max_length=100, blank=True)
    recorded_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="+")
    recorded_at = models.DateTimeField(auto_now_add=True)
    # Payments are cancelled, never deleted, so the record stays complete.
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-received_on", "-id"]


ACTIVE = Q(cancelled_at__isnull=True)

CATEGORIES = [
    ("electricity", "Electricity"),
    ("wasa", "WASA"),
    ("salaries", "Staff salaries"),
    ("diesel", "Diesel"),
    ("maintenance", "Maintenance"),
]


class Entry(models.Model):
    """An expense, or income that is not a service charge."""

    title = models.CharField(max_length=120)
    amount = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    date = models.DateField(db_index=True)
    note = models.CharField(max_length=300, blank=True)
    recorded_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="+")
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True
        ordering = ["-date", "-id"]


class Expense(Entry):
    category = models.CharField(max_length=12, choices=CATEGORIES)


class OtherIncome(Entry):
    pass


class Pin(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="pins")
    key = models.CharField(max_length=20)
    position = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["position"]
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="one_pin_per_item")]
