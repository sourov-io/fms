from django.contrib import admin

from .models import Building, Expense, Flat, OtherIncome, Payment, Slip, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ["phone", "name", "role", "flat", "is_active"]
    list_filter = ["role"]
    fields = ["phone", "name", "role", "flat", "is_active"]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["slip", "amount", "method", "received_on", "recorded_by", "cancelled_at"]

    def has_change_permission(self, request, obj=None):
        return False

    has_delete_permission = has_change_permission


admin.site.register([Building, Flat, Slip, Expense, OtherIncome])
