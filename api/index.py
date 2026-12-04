"""Vercel Python Serverless WSGI entrypoint for Caliber."""

from __future__ import annotations

import os
import sys
from pathlib import Path

BACKEND_DIR = str(Path(__file__).resolve().parent.parent / "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "caliber_project.settings")

from caliber_project.wsgi import application

app = application

__all__ = ["app", "application"]
