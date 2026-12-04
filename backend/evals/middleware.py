"""Middleware to ensure migrations & initial seed data exist on cold start (including Vercel /tmp SQLite)."""

from __future__ import annotations

import threading
from typing import Callable

from django.core.management import call_command
from django.db import connection
from django.http import HttpRequest, HttpResponse

_LOCK = threading.Lock()
_BOOTSTRAPPED = False


def ensure_bootstrapped() -> None:
    """Run pending migrations and seed data once per process if tables are absent."""
    global _BOOTSTRAPPED
    if _BOOTSTRAPPED:
        return
    with _LOCK:
        if _BOOTSTRAPPED:
            return
        existing_tables = connection.introspection.table_names()
        if "evals_evalsuite" not in existing_tables:
            call_command("migrate", interactive=False, verbosity=0)
        from evals.domain.seeds import ensure_seed_data

        ensure_seed_data()
        _BOOTSTRAPPED = True


class EnsureBootstrappedMiddleware:
    """Django middleware ensuring database schema and initial workspace data are ready."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        ensure_bootstrapped()
        return self.get_response(request)
