from django.urls import path

from . import api

urlpatterns = [
    path("session", api.session),
    path("auth/request-code", api.auth_request),
    path("auth/verify", api.auth_verify),
    path("auth/logout", api.auth_logout),
    path("overview", api.overview),
    path("flats", api.flats),
    path("flats/<str:number>", api.flat_detail),
    path("payments", api.payments),
    path("payments/<int:pk>", api.payment_detail),
    path("expenses", api.expenses),
    path("expenses/<int:pk>", api.expense_detail),
    path("other-income", api.other_income),
    path("other-income/<int:pk>", api.other_income_detail),
    path("slips", api.slips),
    path("pins", api.pins),
    path("building", api.building),
]
