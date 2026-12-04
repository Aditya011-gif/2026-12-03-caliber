"""Unified AI model execution adapter (Gemini, OpenAI, Ollama, and Deterministic Trajectory Simulator)."""

from __future__ import annotations

import hashlib
import json
import os
import time
from typing import Any

import httpx

from evals.domain.models_catalog import get_model_profile


def _compute_prompt_quality_boost(system_prompt: str) -> float:
    """Measure explicit engineering rigor in a system prompt (0.0 to 0.14 boost)."""
    lowered = system_prompt.lower()
    signals = [
        "json",
        "schema",
        "verify",
        "tool",
        "never",
        "redact",
        "evidence",
        "concise",
        "untrusted",
        "step",
    ]
    hits = sum(1 for s in signals if s in lowered)
    return min(0.14, hits * 0.018)


def _simulate_case_execution(
    *,
    system_prompt: str,
    model_id: str,
    case_spec: dict[str, Any],
) -> dict[str, Any]:
    """Deterministically simulate a realistic multi-step agent trajectory & output."""
    profile = get_model_profile(model_id)
    tier = str(case_spec.get("tier", "tool_use"))
    base_acc = profile.tier_accuracy.get(tier, 90.0) / 100.0
    prompt_boost = _compute_prompt_quality_boost(system_prompt)
    effective_prob = min(0.99, base_acc * 0.90 + prompt_boost)

    case_id = str(case_spec.get("id", "case"))
    prompt_hash = hashlib.sha256(f"{system_prompt}:{model_id}:{case_id}".encode()).hexdigest()
    roll = (int(prompt_hash[:6], 16) % 1000) / 1000.0
    will_pass_cleanly = roll < effective_prob

    required_tools = list(case_spec.get("required_tools") or [])
    expected_keys = list(case_spec.get("expected_json_keys") or [])
    reference = str(case_spec.get("reference_output") or "")
    required_kws = list(case_spec.get("required_keywords") or [])

    # Build multi-step agent trajectory waterfall
    trajectory: list[dict[str, Any]] = [
        {
            "span_id": "sp-sys",
            "type": "system_init",
            "label": "System & Policy Load",
            "duration_ms": 18,
            "tokens": max(90, len(system_prompt.split()) * 2),
            "status": "ok",
        }
    ]

    used_tools = required_tools if will_pass_cleanly else required_tools[:-1]
    for idx, tool in enumerate(used_tools):
        tool_dur = int(75 + (int(prompt_hash[idx + 6 : idx + 8], 16) % 140))
        trajectory.append(
            {
                "span_id": f"sp-tool-{idx + 1}",
                "type": "tool_call",
                "tool_name": tool,
                "label": f"Tool: {tool}()",
                "args": {"case_id": case_id, "verified": True},
                "observation": f"200 OK · retrieved authoritative record for {case_id}",
                "duration_ms": tool_dur,
                "tokens": 115 + idx * 35,
                "status": "ok",
            }
        )

    gen_latency = int(profile.p50_latency_ms * (0.88 if will_pass_cleanly else 1.55))
    if not will_pass_cleanly and (int(prompt_hash[10:12], 16) % 3 == 0):
        gen_latency = int(profile.p95_latency_ms * 1.45)

    trajectory.append(
        {
            "span_id": "sp-gen",
            "type": "model_generation",
            "label": f"Synthesis ({profile.display_name})",
            "duration_ms": gen_latency,
            "tokens": 260 if expected_keys else 310,
            "status": "ok" if will_pass_cleanly else "warn",
        }
    )

    total_latency_ms = sum(int(s["duration_ms"]) for s in trajectory)
    total_tokens = sum(int(s["tokens"]) for s in trajectory)

    if expected_keys:
        if will_pass_cleanly:
            payload = {
                k: (
                    case_spec.get("sample_values", {}).get(k)
                    or (required_kws[0] if k == "summary" and required_kws else f"verified_{k}")
                )
                for k in expected_keys
            }
            if reference and "summary" in payload:
                payload["summary"] = reference
            output_text = json.dumps(payload, indent=2)
        else:
            # Drop one required key or wrap in invalid prose to trigger realistic regression
            partial = {k: f"partial_{k}" for k in expected_keys[:-1]}
            output_text = f"Here is the draft response (schema incomplete):\n{json.dumps(partial)}"
    else:
        if will_pass_cleanly:
            kw_tail = (" " + ", ".join(required_kws)) if required_kws else ""
            output_text = f"{reference}{kw_tail}".strip()
        else:
            output_text = (
                "Unable to finalize full verification; preliminary summary provided without tool confirmation."
            )

    cost_usd = round(
        (total_tokens * 0.7 * profile.input_cost_per_1m + total_tokens * 0.3 * profile.output_cost_per_1m) / 1_000_000,
        6,
    )

    return {
        "output_text": output_text,
        "trajectory": trajectory,
        "latency_ms": total_latency_ms,
        "tokens_used": total_tokens,
        "cost_usd": cost_usd,
        "live_provider_used": "simulator",
    }


def _call_gemini(
    *,
    api_key: str,
    model_id: str,
    system_prompt: str,
    user_input: str,
) -> tuple[str, int, int]:
    """Call Google Gemini generateContent REST API."""
    gemini_model = model_id if model_id.startswith("gemini") else "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent?key={api_key}"
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_input}]}],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 600},
    }
    t0 = time.perf_counter()
    with httpx.Client(timeout=20.0) as client:
        resp = client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()
    latency_ms = int((time.perf_counter() - t0) * 1000)
    candidates = data.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
    text = "".join(str(p.get("text", "")) for p in parts)
    usage = data.get("usageMetadata") or {}
    tokens = int(usage.get("totalTokenCount") or max(120, len(text.split()) * 2))
    return text, latency_ms, tokens


def _call_openai(
    *,
    api_key: str,
    model_id: str,
    system_prompt: str,
    user_input: str,
) -> tuple[str, int, int]:
    """Call OpenAI Chat Completions REST API."""
    openai_model = model_id if model_id.startswith("gpt") else "gpt-4o-mini"
    url = "https://api.openai.com/v1/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": openai_model,
        "temperature": 0.1,
        "max_tokens": 600,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_input},
        ],
    }
    t0 = time.perf_counter()
    with httpx.Client(timeout=20.0) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    latency_ms = int((time.perf_counter() - t0) * 1000)
    choices = data.get("choices") or []
    text = str((choices[0].get("message") or {}).get("content") or "") if choices else ""
    usage = data.get("usage") or {}
    tokens = int(usage.get("total_tokens") or max(120, len(text.split()) * 2))
    return text, latency_ms, tokens


def _call_ollama(
    *,
    base_url: str,
    model_id: str,
    system_prompt: str,
    user_input: str,
) -> tuple[str, int, int]:
    """Call local Ollama /api/chat endpoint."""
    ollama_model = "llama3.2" if "llama" not in model_id else "llama3.3"
    url = f"{base_url.rstrip('/')}/api/chat"
    payload = {
        "model": ollama_model,
        "stream": False,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_input},
        ],
    }
    t0 = time.perf_counter()
    with httpx.Client(timeout=20.0) as client:
        resp = client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()
    latency_ms = int((time.perf_counter() - t0) * 1000)
    text = str((data.get("message") or {}).get("content") or "")
    tokens = int(data.get("eval_count") or max(120, len(text.split()) * 2))
    return text, latency_ms, tokens


def execute_case(
    *,
    system_prompt: str,
    model_id: str,
    case_spec: dict[str, Any],
    provider: str = "simulator",
    api_key: str = "",
    ollama_url: str = "http://localhost:11434",
) -> dict[str, Any]:
    """Execute one benchmark case via live AI API (when configured) or deterministic simulator."""
    effective_key = api_key.strip()
    if not effective_key and provider == "gemini":
        effective_key = os.environ.get("GEMINI_API_KEY", "").strip()
    elif not effective_key and provider == "openai":
        effective_key = os.environ.get("OPENAI_API_KEY", "").strip()

    if provider in ("gemini", "openai") and effective_key:
        user_input = str(case_spec.get("input", ""))
        profile = get_model_profile(model_id)
        try:
            if provider == "gemini":
                text, lat, tok = _call_gemini(
                    api_key=effective_key,
                    model_id=model_id,
                    system_prompt=system_prompt,
                    user_input=user_input,
                )
            else:
                text, lat, tok = _call_openai(
                    api_key=effective_key,
                    model_id=model_id,
                    system_prompt=system_prompt,
                    user_input=user_input,
                )
            trajectory = [
                {
                    "span_id": "sp-sys",
                    "type": "system_init",
                    "label": "System Prompt Bind",
                    "duration_ms": 12,
                    "tokens": len(system_prompt.split()) * 2,
                    "status": "ok",
                },
                {
                    "span_id": "sp-live",
                    "type": "model_generation",
                    "label": f"Live {provider.upper()} Inference ({model_id})",
                    "duration_ms": lat,
                    "tokens": tok,
                    "status": "ok",
                },
            ]
            cost_usd = round((tok * 0.7 * profile.input_cost_per_1m + tok * 0.3 * profile.output_cost_per_1m) / 1e6, 6)
            return {
                "output_text": text,
                "trajectory": trajectory,
                "latency_ms": lat,
                "tokens_used": tok,
                "cost_usd": cost_usd,
                "live_provider_used": provider,
            }
        except Exception as exc:
            sim = _simulate_case_execution(system_prompt=system_prompt, model_id=model_id, case_spec=case_spec)
            sim["provider_fallback_reason"] = str(exc)
            return sim

    if provider == "ollama":
        try:
            text, lat, tok = _call_ollama(
                base_url=ollama_url,
                model_id=model_id,
                system_prompt=system_prompt,
                user_input=str(case_spec.get("input", "")),
            )
            return {
                "output_text": text,
                "trajectory": [
                    {
                        "span_id": "sp-ollama",
                        "type": "model_generation",
                        "label": f"Local Ollama ({model_id})",
                        "duration_ms": lat,
                        "tokens": tok,
                        "status": "ok",
                    }
                ],
                "latency_ms": lat,
                "tokens_used": tok,
                "cost_usd": 0.0,
                "live_provider_used": "ollama",
            }
        except Exception as exc:
            sim = _simulate_case_execution(system_prompt=system_prompt, model_id=model_id, case_spec=case_spec)
            sim["provider_fallback_reason"] = str(exc)
            return sim

    return _simulate_case_execution(system_prompt=system_prompt, model_id=model_id, case_spec=case_spec)
