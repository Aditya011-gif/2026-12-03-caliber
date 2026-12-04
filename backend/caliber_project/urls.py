"""Root URL routing for Caliber API."""

from django.urls import include, path

urlpatterns = [
    path("api/", include("evals.urls")),
]
