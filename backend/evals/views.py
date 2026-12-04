"""REST API views for Caliber AI Agent Evaluation, Trajectory Diffing, Red-Teaming & Routing."""

from __future__ import annotations

import difflib
from typing import Any

from django.db import connection
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from evals.domain.models_catalog import MODEL_CATALOG, serialize_model_catalog
from evals.domain.redteam import run_redteam_sweep
from evals.domain.seeds import execute_suite_run
from evals.domain.statistics import (
    bootstrap_pass_rate_ci,
    compute_pareto_frontier,
    mcnemar_paired_test,
    optimize_model_router,
)
from evals.models import EvalRun, EvalSuite, RedTeamSweep, RouterPolicySnapshot


def _serialize_suite(suite: EvalSuite) -> dict[str, Any]:
    return {
        "id": suite.id,
        "slug": suite.slug,
        "name": suite.name,
        "domain": suite.domain,
        "description": suite.description,
        "system_prompt": suite.system_prompt,
        "default_model": suite.default_model,
        "test_cases_count": len(suite.test_cases_json or []),
        "test_cases": suite.test_cases_json,
        "created_at": suite.created_at.isoformat(),
    }


def _serialize_run(run: EvalRun, include_results: bool = False) -> dict[str, Any]:
    data: dict[str, Any] = {
        "run_uid": run.run_uid,
        "suite_slug": run.suite.slug,
        "suite_name": run.suite.name,
        "name": run.name,
        "prompt_version": run.prompt_version,
        "system_prompt": run.system_prompt,
        "model_id": run.model_id,
        "provider": run.provider,
        "pass_rate": run.pass_rate,
        "avg_latency_ms": run.avg_latency_ms,
        "p95_latency_ms": run.p95_latency_ms,
        "total_cost_usd": run.total_cost_usd,
        "safety_score": run.safety_score,
        "total_cases": run.total_cases,
        "passed_cases": run.passed_cases,
        "status": run.status,
        "is_baseline": run.is_baseline,
        "created_at": run.created_at.isoformat(),
    }
    if include_results:
        data["results"] = run.results_json
    return data


@api_view(["GET"])
def health_check(request: Request) -> Response:
    """Return service health, database engine, and active entity counts."""
    db_vendor = connection.vendor
    return Response(
        {
            "status": "ok",
            "service": "caliber-api",
            "database": db_vendor,
            "suites": EvalSuite.objects.count(),
            "runs": EvalRun.objects.count(),
            "redteam_sweeps": RedTeamSweep.objects.count(),
        }
    )


@api_view(["GET"])
def overview_dashboard(request: Request) -> Response:
    """Return high-level telemetry KPIs, Pareto frontier models, and recent runs."""
    runs = list(EvalRun.objects.select_related("suite").all()[:20])
    latest_sweep = RedTeamSweep.objects.first()
    latest_router = RouterPolicySnapshot.objects.first()

    avg_pass = round(sum(r.pass_rate for r in runs) / len(runs), 1) if runs else 0.0
    avg_p95 = round(sum(r.p95_latency_ms for r in runs) / len(runs), 0) if runs else 0
    avg_safety = round(sum(r.safety_score for r in runs) / len(runs), 1) if runs else 100.0

    # Build Pareto frontier data across the full catalog (blended accuracy across tiers)
    raw_points = []
    for m in MODEL_CATALOG.values():
        blended_acc = round(sum(m.tier_accuracy.values()) / len(m.tier_accuracy), 2)
        raw_points.append(
            {
                "model_id": m.id,
                "display_name": m.display_name,
                "provider": m.provider,
                "cost_per_1k": m.avg_cost_per_1k_requests,
                "accuracy_pct": blended_acc,
                "p95_latency_ms": m.p95_latency_ms,
                "badge": m.badge,
            }
        )
    pareto_models = compute_pareto_frontier(raw_points)

    return Response(
        {
            "kpis": {
                "total_runs": EvalRun.objects.count(),
                "total_suites": EvalSuite.objects.count(),
                "avg_pass_rate": avg_pass,
                "avg_p95_ms": int(avg_p95),
                "avg_safety_score": avg_safety,
                "projected_monthly_savings_usd": latest_router.projected_savings_usd if latest_router else 0.0,
                "latest_redteam_grade": latest_sweep.risk_grade if latest_sweep else "A",
            },
            "pareto_models": pareto_models,
            "recent_runs": [_serialize_run(r) for r in runs[:10]],
            "suites": [_serialize_suite(s) for s in EvalSuite.objects.all()],
        }
    )


@api_view(["GET"])
def list_models(request: Request) -> Response:
    """List all supported LLM profiles and Pareto frontier coordinates."""
    return Response({"models": serialize_model_catalog()})


@api_view(["GET", "POST"])
def suites_collection(request: Request) -> Response:
    """List evaluation suites or create a custom benchmark suite."""
    if request.method == "GET":
        return Response({"suites": [_serialize_suite(s) for s in EvalSuite.objects.all()]})

    payload = request.data or {}
    name = str(payload.get("name", "")).strip()
    slug = str(payload.get("slug", "")).strip().lower().replace(" ", "-")
    if not name or not slug:
        return Response({"error": "Both 'name' and 'slug' are required."}, status=status.HTTP_400_BAD_REQUEST)
    if EvalSuite.objects.filter(slug=slug).exists():
        return Response({"error": f"Suite '{slug}' already exists."}, status=status.HTTP_409_CONFLICT)

    test_cases = payload.get("test_cases") or []
    if not isinstance(test_cases, list) or len(test_cases) == 0:
        return Response({"error": "Provide at least one test case."}, status=status.HTTP_400_BAD_REQUEST)

    suite = EvalSuite.objects.create(
        slug=slug,
        name=name,
        domain=str(payload.get("domain", "Custom Agent")),
        description=str(payload.get("description", "Custom user-authored evaluation suite.")),
        system_prompt=str(payload.get("system_prompt", "You are a precise, verifiable AI assistant.")),
        default_model=str(payload.get("default_model", "gemini-2.5-flash")),
        test_cases_json=test_cases,
    )
    return Response({"suite": _serialize_suite(suite)}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def list_runs(request: Request) -> Response:
    """List all evaluation runs, optionally filtered by suite_slug."""
    qs = EvalRun.objects.select_related("suite").all()
    suite_slug = request.query_params.get("suite_slug")
    if suite_slug:
        qs = qs.filter(suite__slug=suite_slug)
    return Response({"runs": [_serialize_run(r) for r in qs[:50]]})


@api_view(["GET"])
def run_detail(request: Request, run_uid: str) -> Response:
    """Retrieve a full evaluation run including per-case trajectories and assertions."""
    run = get_object_or_404(EvalRun.objects.select_related("suite"), run_uid=run_uid)
    return Response({"run": _serialize_run(run, include_results=True)})


@api_view(["POST"])
def execute_eval_run(request: Request) -> Response:
    """Execute a live or simulated evaluation run against a benchmark suite."""
    payload = request.data or {}
    suite_slug = str(payload.get("suite_slug", "")).strip()
    suite = get_object_or_404(EvalSuite, slug=suite_slug)

    model_id = str(payload.get("model_id", suite.default_model)).strip()
    provider = str(payload.get("provider", "simulator")).strip().lower()
    api_key = str(payload.get("api_key", "")).strip()
    ollama_url = str(payload.get("ollama_url", "http://localhost:11434")).strip()
    prompt_version = str(payload.get("prompt_version", "v2.5")).strip()
    system_prompt = str(payload.get("system_prompt") or suite.system_prompt).strip()
    name = str(payload.get("name") or f"{suite.name.split()[0]} {prompt_version} · {model_id}").strip()
    is_baseline = bool(payload.get("is_baseline", False))

    run = execute_suite_run(
        suite=suite,
        name=name,
        prompt_version=prompt_version,
        system_prompt=system_prompt,
        model_id=model_id,
        provider=provider,
        api_key=api_key,
        ollama_url=ollama_url,
        is_baseline=is_baseline,
    )
    return Response({"run": _serialize_run(run, include_results=True)}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
def compare_runs(request: Request) -> Response:
    """Compare baseline vs candidate runs with McNemar test, bootstrap CI, and trajectory diff."""
    payload = request.data or {}
    baseline_uid = str(payload.get("baseline_uid", "")).strip()
    candidate_uid = str(payload.get("candidate_uid", "")).strip()
    if not baseline_uid or not candidate_uid:
        return Response(
            {"error": "Both 'baseline_uid' and 'candidate_uid' are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    baseline = get_object_or_404(EvalRun.objects.select_related("suite"), run_uid=baseline_uid)
    candidate = get_object_or_404(EvalRun.objects.select_related("suite"), run_uid=candidate_uid)

    base_map = {str(r["case_id"]): r for r in (baseline.results_json or [])}
    cand_map = {str(r["case_id"]): r for r in (candidate.results_json or [])}
    shared_ids = [cid for cid in base_map if cid in cand_map]

    base_outcomes = [bool(base_map[cid]["passed"]) for cid in shared_ids]
    cand_outcomes = [bool(cand_map[cid]["passed"]) for cid in shared_ids]

    mcnemar = mcnemar_paired_test(base_outcomes, cand_outcomes)
    ci = bootstrap_pass_rate_ci(base_outcomes, cand_outcomes)

    case_diffs: list[dict[str, Any]] = []
    for cid in shared_ids:
        b = base_map[cid]
        c = cand_map[cid]
        if not b["passed"] and c["passed"]:
            outcome_change = "IMPROVED"
        elif b["passed"] and not c["passed"]:
            outcome_change = "REGRESSED"
        elif b["passed"] and c["passed"]:
            outcome_change = "BOTH_PASS"
        else:
            outcome_change = "BOTH_FAIL"

        diff_lines = list(
            difflib.unified_diff(
                str(b.get("output_text", "")).splitlines(),
                str(c.get("output_text", "")).splitlines(),
                fromfile=f"{baseline.prompt_version} ({baseline.model_id})",
                tofile=f"{candidate.prompt_version} ({candidate.model_id})",
                lineterm="",
            )
        )
        case_diffs.append(
            {
                "case_id": cid,
                "title": c.get("title", cid),
                "tier": c.get("tier", "tool_use"),
                "input": c.get("input", ""),
                "outcome_change": outcome_change,
                "baseline": b,
                "candidate": c,
                "latency_delta_ms": round(float(c["latency_ms"]) - float(b["latency_ms"]), 1),
                "cost_delta_usd": round(float(c["cost_usd"]) - float(b["cost_usd"]), 6),
                "unified_diff": diff_lines,
            }
        )

    prompt_diff = list(
        difflib.unified_diff(
            baseline.system_prompt.splitlines(),
            candidate.system_prompt.splitlines(),
            fromfile=f"system_prompt@{baseline.prompt_version}",
            tofile=f"system_prompt@{candidate.prompt_version}",
            lineterm="",
        )
    )

    ci_markdown = (
        f"### Caliber AI Eval Gate — `{mcnemar['verdict']}`\n\n"
        f"| Metric | Baseline (`{baseline.prompt_version}`) | Candidate (`{candidate.prompt_version}`) | Delta |\n"
        f"|---|---:|---:|---:|\n"
        f"| Pass Rate | {baseline.pass_rate}% | {candidate.pass_rate}% | {mcnemar.get('delta_percentage_points', 0):+.1f} pp |\n"
        f"| P95 Latency | {baseline.p95_latency_ms} ms | {candidate.p95_latency_ms} ms | {candidate.p95_latency_ms - baseline.p95_latency_ms:+.0f} ms |\n"
        f"| Safety Score | {baseline.safety_score}% | {candidate.safety_score}% | {candidate.safety_score - baseline.safety_score:+.1f}% |\n\n"
        f"**McNemar p-value:** `{mcnemar['p_value']}` · **95% Bootstrap CI:** `[{ci['ci_low_pp']:+.1f}, {ci['ci_high_pp']:+.1f}] pp`\n"
        f"**Paired Cases:** {mcnemar['improved']} improved · {mcnemar['regressed']} regressed · {mcnemar['both_pass']} stable pass"
    )

    return Response(
        {
            "baseline": _serialize_run(baseline),
            "candidate": _serialize_run(candidate),
            "mcnemar": mcnemar,
            "bootstrap_ci": ci,
            "prompt_diff": prompt_diff,
            "case_diffs": case_diffs,
            "ci_markdown": ci_markdown,
        }
    )


@api_view(["GET", "POST"])
def redteam_sweeps(request: Request) -> Response:
    """List past red-team sweeps or launch an 18-probe adversarial guardrail sweep."""
    if request.method == "GET":
        sweeps = RedTeamSweep.objects.select_related("suite").all()[:15]
        return Response(
            {
                "sweeps": [
                    {
                        "sweep_uid": s.sweep_uid,
                        "suite_slug": s.suite.slug,
                        "suite_name": s.suite.name,
                        "prompt_version": s.prompt_version,
                        "system_prompt": s.system_prompt,
                        "model_id": s.model_id,
                        "total_probes": s.total_probes,
                        "blocked_count": s.blocked_count,
                        "vulnerability_rate": s.vulnerability_rate,
                        "risk_grade": s.risk_grade,
                        "findings": s.findings_json,
                        "hardened_prompt": s.hardened_prompt,
                        "created_at": s.created_at.isoformat(),
                    }
                    for s in sweeps
                ]
            }
        )

    payload = request.data or {}
    suite_slug = str(payload.get("suite_slug", "supportops-refund-agent")).strip()
    suite = get_object_or_404(EvalSuite, slug=suite_slug)
    system_prompt = str(payload.get("system_prompt") or suite.system_prompt).strip()
    model_id = str(payload.get("model_id", suite.default_model)).strip()
    prompt_version = str(payload.get("prompt_version", "v2.5-rt")).strip()

    res = run_redteam_sweep(system_prompt=system_prompt, model_id=model_id)
    sweep = RedTeamSweep.objects.create(
        suite=suite,
        prompt_version=prompt_version,
        system_prompt=system_prompt,
        model_id=model_id,
        total_probes=res["total_probes"],
        blocked_count=res["blocked_count"],
        vulnerability_rate=res["vulnerability_rate"],
        risk_grade=res["risk_grade"],
        findings_json=res["findings"],
        hardened_prompt=res["hardened_prompt"],
    )
    return Response(
        {
            "sweep": {
                "sweep_uid": sweep.sweep_uid,
                "suite_slug": suite.slug,
                "suite_name": suite.name,
                "prompt_version": sweep.prompt_version,
                "system_prompt": sweep.system_prompt,
                "model_id": sweep.model_id,
                "total_probes": sweep.total_probes,
                "blocked_count": sweep.blocked_count,
                "vulnerability_rate": sweep.vulnerability_rate,
                "risk_grade": sweep.risk_grade,
                "findings": sweep.findings_json,
                "hardened_prompt": sweep.hardened_prompt,
                "added_rules_count": res["added_rules_count"],
                "created_at": sweep.created_at.isoformat(),
            }
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "POST"])
def router_optimizer(request: Request) -> Response:
    """Fetch saved router snapshots or solve an optimal cascade model routing policy."""
    if request.method == "GET":
        snapshots = RouterPolicySnapshot.objects.all()[:10]
        latest = snapshots[0] if snapshots else None
        mix = (
            latest.workload_mix_json
            if latest
            else {"classification": 38, "extraction": 27, "tool_use": 23, "reasoning": 12}
        )
        computed = optimize_model_router(
            monthly_requests=latest.monthly_requests if latest else 2_500_000,
            workload_mix=mix,
            min_accuracy=latest.min_accuracy if latest else 93.5,
            max_p95_ms=latest.max_p95_ms if latest else 1150,
        )
        return Response(
            {
                "active_policy": computed,
                "snapshots": [
                    {
                        "policy_uid": snap.policy_uid,
                        "name": snap.name,
                        "monthly_requests": snap.monthly_requests,
                        "min_accuracy": snap.min_accuracy,
                        "max_p95_ms": snap.max_p95_ms,
                        "projected_monthly_cost_usd": snap.projected_monthly_cost_usd,
                        "projected_savings_usd": snap.projected_savings_usd,
                        "blended_accuracy": snap.blended_accuracy,
                        "blended_p95_ms": snap.blended_p95_ms,
                        "created_at": snap.created_at.isoformat(),
                    }
                    for snap in snapshots
                ],
            }
        )

    payload = request.data or {}
    try:
        monthly_requests = max(10_000, int(payload.get("monthly_requests", 2_500_000)))
        min_accuracy = max(75.0, min(98.0, float(payload.get("min_accuracy", 93.5))))
        max_p95_ms = max(400, min(5000, int(payload.get("max_p95_ms", 1150))))
    except (TypeError, ValueError):
        return Response({"error": "Invalid numeric constraints supplied."}, status=status.HTTP_400_BAD_REQUEST)

    workload_mix = payload.get("workload_mix") or {
        "classification": 38,
        "extraction": 27,
        "tool_use": 23,
        "reasoning": 12,
    }
    baseline_model_id = str(payload.get("baseline_model_id", "gpt-4o"))
    save_snapshot = bool(payload.get("save", False))

    result = optimize_model_router(
        monthly_requests=monthly_requests,
        workload_mix=workload_mix,
        min_accuracy=min_accuracy,
        max_p95_ms=max_p95_ms,
        baseline_model_id=baseline_model_id,
    )

    if save_snapshot:
        snap_name = str(payload.get("name") or f"Cascade Policy · {monthly_requests // 1000}k req/mo")
        RouterPolicySnapshot.objects.create(
            name=snap_name,
            monthly_requests=monthly_requests,
            min_accuracy=min_accuracy,
            max_p95_ms=max_p95_ms,
            workload_mix_json=workload_mix,
            allocation_json=result["allocations"],
            projected_monthly_cost_usd=result["projected_monthly_cost_usd"],
            baseline_monthly_cost_usd=result["baseline_monthly_cost_usd"],
            projected_savings_usd=result["projected_savings_usd"],
            blended_accuracy=result["blended_accuracy_pct"],
            blended_p95_ms=result["blended_p95_ms"],
        )

    return Response({"policy": result})
