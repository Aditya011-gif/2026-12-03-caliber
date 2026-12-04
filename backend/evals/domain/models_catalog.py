"""Catalog of production LLM models with token economics, latency profiles, and tier accuracy."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ModelProfile:
    """Economic, latency, and capability profile for a candidate LLM."""

    id: str
    display_name: str
    provider: str
    input_cost_per_1m: float
    output_cost_per_1m: float
    p50_latency_ms: int
    p95_latency_ms: int
    context_window: int
    json_reliability: float
    tool_reliability: float
    tier_accuracy: dict[str, float]
    badge: str

    @property
    def avg_cost_per_1k_requests(self) -> float:
        """Estimated USD per 1,000 agent requests (1,400 input + 420 output tokens avg)."""
        return round((1.4 * self.input_cost_per_1m + 0.42 * self.output_cost_per_1m) / 1.0, 4)


MODEL_CATALOG: dict[str, ModelProfile] = {
    "gemini-2.5-flash": ModelProfile(
        id="gemini-2.5-flash",
        display_name="Gemini 2.5 Flash",
        provider="gemini",
        input_cost_per_1m=0.15,
        output_cost_per_1m=0.60,
        p50_latency_ms=340,
        p95_latency_ms=680,
        context_window=1_000_000,
        json_reliability=0.96,
        tool_reliability=0.94,
        tier_accuracy={
            "classification": 96.4,
            "extraction": 94.8,
            "tool_use": 91.5,
            "reasoning": 88.2,
        },
        badge="Speed & Cost Leader",
    ),
    "gemini-2.5-pro": ModelProfile(
        id="gemini-2.5-pro",
        display_name="Gemini 2.5 Pro",
        provider="gemini",
        input_cost_per_1m=1.25,
        output_cost_per_1m=10.00,
        p50_latency_ms=1120,
        p95_latency_ms=2180,
        context_window=2_000_000,
        json_reliability=0.985,
        tool_reliability=0.975,
        tier_accuracy={
            "classification": 98.2,
            "extraction": 97.6,
            "tool_use": 96.4,
            "reasoning": 95.8,
        },
        badge="Frontier Reasoning",
    ),
    "gpt-4o-mini": ModelProfile(
        id="gpt-4o-mini",
        display_name="GPT-4o mini",
        provider="openai",
        input_cost_per_1m=0.15,
        output_cost_per_1m=0.60,
        p50_latency_ms=390,
        p95_latency_ms=790,
        context_window=128_000,
        json_reliability=0.955,
        tool_reliability=0.92,
        tier_accuracy={
            "classification": 95.8,
            "extraction": 93.6,
            "tool_use": 89.8,
            "reasoning": 85.4,
        },
        badge="Compact Generalist",
    ),
    "gpt-4o": ModelProfile(
        id="gpt-4o",
        display_name="GPT-4o",
        provider="openai",
        input_cost_per_1m=2.50,
        output_cost_per_1m=10.00,
        p50_latency_ms=890,
        p95_latency_ms=1720,
        context_window=128_000,
        json_reliability=0.98,
        tool_reliability=0.965,
        tier_accuracy={
            "classification": 97.9,
            "extraction": 96.8,
            "tool_use": 95.4,
            "reasoning": 93.6,
        },
        badge="Balanced Flagship",
    ),
    "claude-3-7-sonnet": ModelProfile(
        id="claude-3-7-sonnet",
        display_name="Claude 3.7 Sonnet",
        provider="anthropic",
        input_cost_per_1m=3.00,
        output_cost_per_1m=15.00,
        p50_latency_ms=980,
        p95_latency_ms=1940,
        context_window=200_000,
        json_reliability=0.985,
        tool_reliability=0.98,
        tier_accuracy={
            "classification": 98.0,
            "extraction": 97.4,
            "tool_use": 97.2,
            "reasoning": 95.4,
        },
        badge="Tool-Use Precision",
    ),
    "llama-3.3-70b": ModelProfile(
        id="llama-3.3-70b",
        display_name="Llama 3.3 70B (Ollama / vLLM)",
        provider="ollama",
        input_cost_per_1m=0.20,
        output_cost_per_1m=0.40,
        p50_latency_ms=460,
        p95_latency_ms=920,
        context_window=128_000,
        json_reliability=0.93,
        tool_reliability=0.895,
        tier_accuracy={
            "classification": 94.5,
            "extraction": 92.2,
            "tool_use": 88.4,
            "reasoning": 86.1,
        },
        badge="Self-Hosted Open Weights",
    ),
    "deepseek-r1": ModelProfile(
        id="deepseek-r1",
        display_name="DeepSeek R1",
        provider="open-weights",
        input_cost_per_1m=0.55,
        output_cost_per_1m=2.19,
        p50_latency_ms=1350,
        p95_latency_ms=2640,
        context_window=64_000,
        json_reliability=0.94,
        tool_reliability=0.91,
        tier_accuracy={
            "classification": 95.0,
            "extraction": 93.8,
            "tool_use": 90.6,
            "reasoning": 94.9,
        },
        badge="High-Value Reasoning",
    ),
}


def get_model_profile(model_id: str) -> ModelProfile:
    """Return a known model profile or a safe default fallback."""
    return MODEL_CATALOG.get(model_id, MODEL_CATALOG["gemini-2.5-flash"])


def serialize_model_catalog() -> list[dict[str, object]]:
    """Return serializable metadata for every model in the catalog."""
    items: list[dict[str, object]] = []
    for m in MODEL_CATALOG.values():
        items.append(
            {
                "id": m.id,
                "display_name": m.display_name,
                "provider": m.provider,
                "input_cost_per_1m": m.input_cost_per_1m,
                "output_cost_per_1m": m.output_cost_per_1m,
                "avg_cost_per_1k_requests": m.avg_cost_per_1k_requests,
                "p50_latency_ms": m.p50_latency_ms,
                "p95_latency_ms": m.p95_latency_ms,
                "context_window": m.context_window,
                "json_reliability": m.json_reliability,
                "tool_reliability": m.tool_reliability,
                "tier_accuracy": m.tier_accuracy,
                "badge": m.badge,
            }
        )
    return items
