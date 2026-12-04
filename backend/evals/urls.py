"""URL routes for Caliber REST API."""

from django.urls import path

from evals import views

urlpatterns = [
    path("health", views.health_check, name="health"),
    path("overview", views.overview_dashboard, name="overview"),
    path("models", views.list_models, name="models"),
    path("suites", views.suites_collection, name="suites"),
    path("runs", views.list_runs, name="runs"),
    path("runs/execute", views.execute_eval_run, name="run-execute"),
    path("runs/compare", views.compare_runs, name="run-compare"),
    path("runs/<str:run_uid>", views.run_detail, name="run-detail"),
    path("redteam", views.redteam_sweeps, name="redteam"),
    path("router", views.router_optimizer, name="router"),
]
