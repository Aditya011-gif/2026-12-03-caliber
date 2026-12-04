"""Statistical significance testing, Pareto frontier sorting, and cascade model routing."""

from __future__ import annotations

import math
import random
from typing import Any

from evals.domain.models_catalog import MODEL_CATALOG


def mcnemar_paired_test(baseline: list[bool], candidate: list[bool]) -> dict[str, Any]:
    """Compute exact McNemar's paired test comparing baseline vs candidate binary pass outcomes."""
    n = min(len(baseline), len(candidate))
    if n == 0:
        return {
            "total_paired": 0,
            "both_pass": 0,
            "improved": 0,
            "regressed": 0,
            "both_fail": 0,
            "p_value": 1.0,
            "significant": False,
            "verdict": "INSUFFICIENT_DATA",
        }

    both_pass = 0
    improved = 0  # baseline failed, candidate passed (b)
    regressed = 0  # baseline passed, candidate failed (c)
    both_fail = 0

    for i in range(n):
        a = bool(baseline[i])
        b = bool(candidate[i])
        if a and b:
            both_pass += 1
        elif not a and b:
            improved += 1
        elif a and not b:
            regressed += 1
        else:
            both_fail += 1

    discordant = improved + regressed
    if discordant == 0:
        p_value = 1.0
    elif discordant <= 25:
        k = min(improved, regressed)
        tail = sum(math.comb(discordant, j) * (0.5**discordant) for j in range(k + 1))
        p_value = min(1.0, 2.0 * tail)
    else:
        chi2 = ((abs(improved - regressed) - 1.0) ** 2) / discordant
        p_value = math.erfc(math.sqrt(chi2 / 2.0))

    delta_pp = ((improved - regressed) / n) * 100.0
    significant = p_value < 0.05
    if regressed > 0 and delta_pp < 0:
        verdict = "BLOCKED_REGRESSION"
    elif delta_pp > 0 and significant:
        verdict = "APPROVED_SIGNIFICANT_GAIN"
    elif regressed == 0 and improved >= 0:
        verdict = "APPROVED_SAFE"
    else:
        verdict = "REVIEW_REQUIRED"

    return {
        "total_paired": n,
        "both_pass": both_pass,
        "improved": improved,
        "regressed": regressed,
        "both_fail": both_fail,
        "delta_percentage_points": round(delta_pp, 2),
        "p_value": round(p_value, 4),
        "significant": significant,
        "verdict": verdict,
    }


def bootstrap_pass_rate_ci(
    baseline: list[bool],
    candidate: list[bool],
    n_resamples: int = 1000,
    seed: int = 42,
) -> dict[str, float]:
    """Compute deterministic 95% bootstrap confidence interval on pass-rate delta (pp)."""
    n = min(len(baseline), len(candidate))
    if n == 0:
        return {"mean_delta_pp": 0.0, "ci_low_pp": 0.0, "ci_high_pp": 0.0}

    rng = random.Random(seed)
    deltas: list[float] = []
    for _ in range(n_resamples):
        b_sum = 0
        c_sum = 0
        for _ in range(n):
            idx = rng.randrange(n)
            b_sum += 1 if baseline[idx] else 0
            c_sum += 1 if candidate[idx] else 0
        deltas.append(((c_sum - b_sum) / n) * 100.0)

    deltas.sort()
    low_idx = max(0, int(0.025 * n_resamples))
    high_idx = min(n_resamples - 1, int(0.975 * n_resamples))
    observed = ((sum(1 for x in candidate[:n] if x) - sum(1 for x in baseline[:n] if x)) / n) * 100.0

    return {
        "mean_delta_pp": round(observed, 2),
        "ci_low_pp": round(deltas[low_idx], 2),
        "ci_high_pp": round(deltas[high_idx], 2),
    }


def compute_pareto_frontier(points: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Mark 2D Pareto-optimal models (minimize cost_per_1k, maximize accuracy_pct)."""
    annotated: list[dict[str, Any]] = []
    for p in points:
        cost = float(p["cost_per_1k"])
        acc = float(p["accuracy_pct"])
        dominated = any(
            other is not p
            and float(other["cost_per_1k"]) <= cost
            and float(other["accuracy_pct"]) >= acc
            and (float(other["cost_per_1k"]) < cost or float(other["accuracy_pct"]) > acc)
            for other in points
        )
        annotated.append({**p, "is_pareto_optimal": not dominated})

    annotated.sort(key=lambda item: (float(item["cost_per_1k"]), -float(item["accuracy_pct"])))
    return annotated


def optimize_model_router(
    *,
    monthly_requests: int,
    workload_mix: dict[str, float],
    min_accuracy: float,
    max_p95_ms: int,
    baseline_model_id: str = "gpt-4o",
) -> dict[str, Any]:
    """Solve constrained tier-to-model assignment minimizing monthly spend subject to SLAs."""
    tiers = ["classification", "extraction", "tool_use", "reasoning"]
    raw_weights = {t: max(0.0, float(workload_mix.get(t, 25.0))) for t in tiers}
    weight_sum = sum(raw_weights.values()) or 100.0
    shares = {t: raw_weights[t] / weight_sum for t in tiers}

    models = list(MODEL_CATALOG.values())
    # Start with fastest/cheapest model per tier, then upgrade the tier with highest accuracy-gain / cost-delta
    # until blended accuracy >= min_accuracy and blended p95 <= max_p95_ms (or max accuracy reached).
    tier_choices: dict[str, str] = {}
    for tier in tiers:
        cheapest = min(models, key=lambda m: m.avg_cost_per_1k_requests)
        tier_choices[tier] = cheapest.id

    def _evaluate(assignment: dict[str, str]) -> tuple[float, float, float]:
        cost_1k = 0.0
        acc = 0.0
        p95 = 0.0
        for t in tiers:
            m = MODEL_CATALOG[assignment[t]]
            w = shares[t]
            cost_1k += w * m.avg_cost_per_1k_requests
            acc += w * m.tier_accuracy[t]
            p95 += w * m.p95_latency_ms
        monthly_cost = (monthly_requests / 1000.0) * cost_1k
        return monthly_cost, acc, p95

    for _ in range(32):
        curr_cost, curr_acc, curr_p95 = _evaluate(tier_choices)
        if curr_acc >= min_accuracy and curr_p95 <= max_p95_ms:
            break

        best_upgrade: tuple[float, str, str] | None = None
        for tier in tiers:
            curr_model = MODEL_CATALOG[tier_choices[tier]]
            for cand in models:
                if cand.id == curr_model.id:
                    continue
                acc_gain = (cand.tier_accuracy[tier] - curr_model.tier_accuracy[tier]) * shares[tier]
                p95_delta = (cand.p95_latency_ms - curr_model.p95_latency_ms) * shares[tier]
                cost_delta = max(
                    0.01, (cand.avg_cost_per_1k_requests - curr_model.avg_cost_per_1k_requests) * shares[tier]
                )

                need_acc = curr_acc < min_accuracy
                need_lat = curr_p95 > max_p95_ms
                helpful = (need_acc and acc_gain > 0) or (need_lat and p95_delta < 0)
                if not helpful:
                    continue

                if need_lat and p95_delta < 0 and not need_acc:
                    score = (-p95_delta) / cost_delta
                else:
                    latency_penalty = 0.35 if (need_lat and p95_delta > 0) else 1.0
                    score = (max(0.0, acc_gain) * latency_penalty) / cost_delta

                if best_upgrade is None or score > best_upgrade[0]:
                    best_upgrade = (score, tier, cand.id)

        if best_upgrade is None:
            break
        _, target_tier, target_model = best_upgrade
        tier_choices[target_tier] = target_model

    opt_cost, opt_acc, opt_p95 = _evaluate(tier_choices)

    baseline_model = MODEL_CATALOG.get(baseline_model_id, MODEL_CATALOG["gpt-4o"])
    base_cost_1k = baseline_model.avg_cost_per_1k_requests
    baseline_monthly_cost = (monthly_requests / 1000.0) * base_cost_1k
    baseline_acc = sum(shares[t] * baseline_model.tier_accuracy[t] for t in tiers)
    baseline_p95 = baseline_model.p95_latency_ms

    savings_usd = max(0.0, baseline_monthly_cost - opt_cost)
    savings_pct = (savings_usd / baseline_monthly_cost * 100.0) if baseline_monthly_cost > 0 else 0.0

    allocations = []
    for tier in tiers:
        m = MODEL_CATALOG[tier_choices[tier]]
        req_count = int(round(monthly_requests * shares[tier]))
        tier_cost = (req_count / 1000.0) * m.avg_cost_per_1k_requests
        allocations.append(
            {
                "tier": tier,
                "share_pct": round(shares[tier] * 100.0, 1),
                "monthly_requests": req_count,
                "model_id": m.id,
                "model_name": m.display_name,
                "provider": m.provider,
                "tier_accuracy_pct": m.tier_accuracy[tier],
                "p95_latency_ms": m.p95_latency_ms,
                "monthly_cost_usd": round(tier_cost, 2),
            }
        )

    yaml_lines = [
        "version: 1",
        "router: caliber-cascade-v2",
        f"sla:\n  min_accuracy_pct: {min_accuracy}\n  max_p95_latency_ms: {max_p95_ms}",
        "routes:",
    ]
    for a in allocations:
        yaml_lines.append(
            f"  - intent_tier: {a['tier']}\n"
            f"    model: {a['model_id']}\n"
            f"    provider: {a['provider']}\n"
            f"    fallback: {baseline_model.id}"
        )

    ts_snippet = (
        "import { createCaliberRouter } from '@caliber-ai/router';\n\n"
        "export const agentRouter = createCaliberRouter({\n"
        f"  minAccuracy: {min_accuracy},\n"
        f"  maxP95LatencyMs: {max_p95_ms},\n"
        "  tiers: {\n"
        + "\n".join(
            f"    {a['tier']}: {{ primary: '{a['model_id']}', fallback: '{baseline_model.id}' }}," for a in allocations
        )
        + "\n  },\n});"
    )

    return {
        "monthly_requests": monthly_requests,
        "min_accuracy": min_accuracy,
        "max_p95_ms": max_p95_ms,
        "baseline_model_id": baseline_model.id,
        "baseline_monthly_cost_usd": round(baseline_monthly_cost, 2),
        "baseline_accuracy_pct": round(baseline_acc, 2),
        "baseline_p95_ms": baseline_p95,
        "projected_monthly_cost_usd": round(opt_cost, 2),
        "projected_savings_usd": round(savings_usd, 2),
        "savings_pct": round(savings_pct, 1),
        "blended_accuracy_pct": round(opt_acc, 2),
        "blended_p95_ms": int(round(opt_p95)),
        "sla_met": opt_acc >= min_accuracy and opt_p95 <= max_p95_ms,
        "allocations": allocations,
        "export_yaml": "\n".join(yaml_lines),
        "export_typescript": ts_snippet,
    }
