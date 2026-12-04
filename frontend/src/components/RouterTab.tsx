"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Copy, Route, SlidersHorizontal } from "lucide-react";
import { caliberApi } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { RouterPolicy } from "@/types/caliber";

export function RouterTab() {
  const { pushToast } = useToast();
  const [monthlyRequests, setMonthlyRequests] = useState(2_500_000);
  const [minAccuracy, setMinAccuracy] = useState(93.5);
  const [maxP95Ms, setMaxP95Ms] = useState(1150);
  const [mix, setMix] = useState<Record<string, number>>({
    classification: 38,
    extraction: 27,
    tool_use: 23,
    reasoning: 12,
  });
  const [policy, setPolicy] = useState<RouterPolicy | null>(null);
  const [exportFormat, setExportFormat] = useState<"yaml" | "ts">("ts");
  const [solving, setSolving] = useState(false);

  useEffect(() => {
    caliberApi
      .getRouterPolicy()
      .then((res) => setPolicy(res.active_policy))
      .catch((err: Error) => pushToast("Router Load Error", err.message, "error"));
  }, [pushToast]);

  const solvePolicy = async (save = false) => {
    setSolving(true);
    try {
      const res = await caliberApi.optimizeRouter({
        monthly_requests: monthlyRequests,
        min_accuracy: minAccuracy,
        max_p95_ms: maxP95Ms,
        workload_mix: mix,
        save,
      });
      setPolicy(res.policy);
      if (save) {
        pushToast(
          "Saved Router Policy",
          `Projected savings: $${res.policy.projected_savings_usd.toLocaleString()}/mo`,
          "success"
        );
      }
    } catch (err) {
      pushToast("Optimization Error", (err as Error).message, "error");
    } finally {
      setSolving(false);
    }
  };

  const copyConfig = async () => {
    if (!policy) return;
    const text = exportFormat === "ts" ? policy.export_typescript : policy.export_yaml;
    try {
      await navigator.clipboard.writeText(text);
      pushToast("Copied Router Config", `Exported ${exportFormat.toUpperCase()} routing policy`, "success");
    } catch {
      pushToast("Clipboard error", "Copy manually from the code panel.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="surface-card space-y-5 rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Cascade SLA &amp; Traffic Constraints</h2>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Monthly Requests</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {(monthlyRequests / 1_000_000).toFixed(2)}M / mo
              </span>
            </div>
            <input
              type="range"
              min={100_000}
              max={10_000_000}
              step={100_000}
              value={monthlyRequests}
              onChange={(e) => setMonthlyRequests(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Minimum Blended Accuracy SLA</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">{minAccuracy}%</span>
            </div>
            <input
              type="range"
              min={88}
              max={97.5}
              step={0.5}
              value={minAccuracy}
              onChange={(e) => setMinAccuracy(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Max P95 Latency Budget</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">{maxP95Ms} ms</span>
            </div>
            <input
              type="range"
              min={700}
              max={2400}
              step={50}
              value={maxP95Ms}
              onChange={(e) => setMaxP95Ms(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Workload Intent Mix Weights</p>
            {(["classification", "extraction", "tool_use", "reasoning"] as const).map((tier) => (
              <div key={tier}>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="capitalize text-[var(--text-secondary)]">{tier.replace("_", " ")}</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{mix[tier]}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  value={mix[tier]}
                  onChange={(e) => setMix((prev) => ({ ...prev, [tier]: Number(e.target.value) }))}
                  className="w-full accent-[var(--accent-secondary)]"
                />
              </div>
            ))}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={solving}
              onClick={() => solvePolicy(false)}
              className="flex-1 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              {solving ? "Solving..." : "Solve Optimal Cascade"}
            </button>
            <button
              type="button"
              disabled={solving}
              onClick={() => solvePolicy(true)}
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Save Snapshot
            </button>
          </div>
        </div>

        {/* Optimization Result */}
        <div className="surface-card space-y-5 rounded-2xl p-5 lg:col-span-7">
          {!policy ? (
            <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Monthly Savings</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--success)]">
                    ${policy.projected_savings_usd.toLocaleString()}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[var(--success)]">
                    -{policy.savings_pct}% vs {policy.baseline_model_id}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Blended Accuracy</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
                    {policy.blended_accuracy_pct}%
                  </p>
                  <p className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <CheckCircle2 className="h-3 w-3 text-[var(--success)]" />
                    {policy.sla_met ? "Meets SLA" : "Closest feasible"}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Blended P95 Latency</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
                    {policy.blended_p95_ms} ms
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    Cascade spend: ${policy.projected_monthly_cost_usd.toLocaleString()}/mo
                  </p>
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Route className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Tier-by-Tier Model Assignment
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {policy.allocations.map((a) => (
                    <div
                      key={a.tier}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold capitalize text-[var(--text-primary)]">
                          {a.tier.replace("_", " ")} ({a.share_pct}%)
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--success)]">
                          ${a.monthly_cost_usd.toLocaleString()}/mo
                        </span>
                      </div>
                      <p className="mt-1 font-mono-tabular text-xs font-bold text-[var(--accent)]">{a.model_name}</p>
                      <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        {a.tier_accuracy_pct}% acc · {a.p95_latency_ms}ms P95
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exportable Router SDK / YAML */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExportFormat("ts")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        exportFormat === "ts"
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      }`}
                    >
                      TypeScript SDK
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat("yaml")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        exportFormat === "yaml"
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      }`}
                    >
                      YAML Policy
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={copyConfig}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
                <pre className="max-h-52 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[#0b0d14] p-3.5 font-mono-tabular text-[11px] leading-relaxed text-indigo-200">
                  {exportFormat === "ts" ? policy.export_typescript : policy.export_yaml}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
