# syntax=docker/dockerfile:1

FROM python:3.12-slim AS backend-base
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt gunicorn psycopg[binary]

COPY backend /app/backend
WORKDIR /app/backend
RUN python manage.py collectstatic --noinput || true

EXPOSE 8000
CMD ["gunicorn", "caliber_project.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2"]
