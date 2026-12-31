from django.contrib import admin
from django.urls import include, path, re_path

from building.site import index

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("building.urls")),
    # Every other address belongs to the React app.
    re_path(r"^(?!api/|admin/|static/|assets/).*$", index),
]
