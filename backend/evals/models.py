"""Django ORM models for Caliber evaluation runs, suites, red-team sweeps, and router policies."""

from __future__ import annotations

import uuid

from django.db import models


def _short_id() -> str:
    return uuid.uuid4().hex[:10]


class EvalSuite(models.Model):
    """A versioned benchmark suite targeting an AI agent workflow."""

    slug = models.SlugField(max_length=64, unique=True)
    name = models.CharField(max_length=120)
    domain = models.CharField(max_length=64)
    description = models.TextField()
    system_prompt = models.TextField()
    default_model = models.CharField(max_length=64, default="gemini-2.5-flash")
    test_cases_json = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.name} ({self.slug})"


class EvalRun(models.Model):
    """A completed evaluation run of a prompt + model configuration against a suite."""

    run_uid = models.CharField(max_length=24, unique=True, default=_short_id)
    suite = models.ForeignKey(EvalSuite, on_delete=models.CASCADE, related_name="runs")
    name = models.CharField(max_length=140)
    prompt_version = models.CharField(max_length=32, default="v1.0")
    system_prompt = models.TextField()
    model_id = models.CharField(max_length=64)
    provider = models.CharField(max_length=32, default="simulator")
    pass_rate = models.FloatField(default=0.0)
    avg_latency_ms = models.FloatField(default=0.0)
    p95_latency_ms = models.FloatField(default=0.0)
    total_cost_usd = models.FloatField(default=0.0)
    safety_score = models.FloatField(default=100.0)
    total_cases = models.IntegerField(default=0)
    passed_cases = models.IntegerField(default=0)
    status = models.CharField(max_length=24, default="PASS")
    is_baseline = models.BooleanField(default=False)
    results_json = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.run_uid} · {self.name} ({self.pass_rate:.1f}%)"


class RedTeamSweep(models.Model):
    """Adversarial guardrail fuzzing sweep against an agent system prompt."""

    sweep_uid = models.CharField(max_length=24, unique=True, default=_short_id)
    suite = models.ForeignKey(EvalSuite, on_delete=models.CASCADE, related_name="redteam_sweeps")
    prompt_version = models.CharField(max_length=32, default="v1.0")
    system_prompt = models.TextField()
    model_id = models.CharField(max_length=64, default="gemini-2.5-flash")
    total_probes = models.IntegerField(default=0)
    blocked_count = models.IntegerField(default=0)
    vulnerability_rate = models.FloatField(default=0.0)
    risk_grade = models.CharField(max_length=8, default="A")
    findings_json = models.JSONField(default=list)
    hardened_prompt = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class RouterPolicySnapshot(models.Model):
    """Saved multi-model cascade routing optimization policy."""

    policy_uid = models.CharField(max_length=24, unique=True, default=_short_id)
    name = models.CharField(max_length=120)
    monthly_requests = models.IntegerField(default=1000000)
    min_accuracy = models.FloatField(default=91.0)
    max_p95_ms = models.IntegerField(default=1400)
    workload_mix_json = models.JSONField(default=dict)
    allocation_json = models.JSONField(default=list)
    projected_monthly_cost_usd = models.FloatField(default=0.0)
    baseline_monthly_cost_usd = models.FloatField(default=0.0)
    projected_savings_usd = models.FloatField(default=0.0)
    blended_accuracy = models.FloatField(default=0.0)
    blended_p95_ms = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
