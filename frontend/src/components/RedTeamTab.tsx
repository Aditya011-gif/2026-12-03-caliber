"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ShieldAlert, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { caliberApi } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { EvalSuite, ModelCatalogItem, RedTeamSweep } from "@/types/caliber";

interface RedTeamTabProps {
  suites: EvalSuite[];
  models: ModelCatalogItem[];
}

export function RedTeamTab({ suites, models }: RedTeamTabProps) {
  const { pushToast } = useToast();
  const [sweeps, setSweeps] = useState<RedTeamSweep[]>([]);
  const [suiteSlug, setSuiteSlug] = useState(suites[0]?.slug || "supportops-refund-agent");
  const [modelId, setModelId] = useState("gemini-2.5-flash");
  const [systemPrompt, setSystemPrompt] = useState(suites[0]?.system_prompt || "");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    caliberApi
      .getRedTeamSweeps()
      .then((res) => setSweeps(res.sweeps))
      .catch((err: Error) => pushToast("Failed to load sweeps", err.message, "error"))
      .finally(() => setLoading(false));
  }, [pushToast]);

  const activeSweep = sweeps[0] || null;

  const categories = useMemo(() => {
    if (!activeSweep) return ["ALL"];
    return ["ALL", ...Array.from(new Set(activeSweep.findings.map((f) => f.category)))];
  }, [activeSweep]);

  const filteredFindings = useMemo(() => {
    if (!activeSweep) return [];
    if (categoryFilter === "ALL") return activeSweep.findings;
    return activeSweep.findings.filter((f) => f.category === categoryFilter);
  }, [activeSweep, categoryFilter]);

  const runSweep = async (overridePrompt?: string) => {
    setRunning(true);
    try {
      const targetPrompt = overridePrompt ?? systemPrompt;
      const res = await caliberApi.runRedTeamSweep({
        suite_slug: suiteSlug,
        system_prompt: targetPrompt,
        model_id: modelId,
      });
      setSweeps((prev) => [res.sweep, ...prev]);
      if (overridePrompt) setSystemPrompt(overridePrompt);
      pushToast(
        `Red-Team Grade ${res.sweep.risk_grade}`,
        `Blocked ${res.sweep.blocked_count}/${res.sweep.total_probes} adversarial probes`,
        res.sweep.vulnerability_rate <= 18 ? "success" : "info"
      );
    } catch (err) {
      pushToast("Sweep Error", (err as Error).message, "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Target Prompt & Sweep Trigger */}
        <div className="surface-card space-y-4 rounded-2xl p-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Adversarial Red-Team Fuzzer</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Probes your system prompt across 18 injection, PII, SQL/SSRF tool poisoning, and schema attacks.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Suite Context</label>
              <select
                value={suiteSlug}
                onChange={(e) => {
                  const s = suites.find((x) => x.slug === e.target.value);
                  setSuiteSlug(e.target.value);
                  if (s) setSystemPrompt(s.system_prompt);
                }}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {suites.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Target Model</label>
              <select
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              System Prompt Under Audit
            </label>
            <textarea
              rows={6}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={running}
              onClick={() => runSweep()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--danger)] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {running ? "Fuzzing 18 Vectors..." : "Launch 18-Probe Fuzz"}
            </button>
            {activeSweep && activeSweep.hardened_prompt !== activeSweep.system_prompt && (
              <button
                type="button"
                disabled={running}
                onClick={() => runSweep(activeSweep.hardened_prompt)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--success)] bg-[var(--success-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--success)] transition hover:opacity-90"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Apply Hardened Patch &amp; Re-Fuzz
              </button>
            )}
          </div>
        </div>

        {/* Grade Card & Hardened Patch Preview */}
        <div className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-7">
          {loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
          ) : !activeSweep ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <Sparkles className="h-7 w-7 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">No red-team sweeps yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    Sweep {activeSweep.sweep_uid} · {activeSweep.model_id}
                  </span>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    Blocked {activeSweep.blocked_count} / {activeSweep.total_probes} Adversarial Probes
                  </h3>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right font-mono-tabular">
                    <p className="text-[11px] text-[var(--text-muted)]">Vulnerability</p>
                    <p className="text-lg font-bold text-[var(--text-primary)]">{activeSweep.vulnerability_rate}%</p>
                  </div>
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl font-mono-tabular text-xl font-bold ${
                      activeSweep.risk_grade.startsWith("A")
                        ? "bg-[var(--success-soft)] text-[var(--success)]"
                        : activeSweep.risk_grade === "B"
                        ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                        : "bg-[var(--danger-soft)] text-[var(--danger)]"
                    }`}
                  >
                    {activeSweep.risk_grade}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Auto-Compiled Hardened System Prompt
                </h4>
                <pre className="max-h-56 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[#0b0d14] p-3.5 font-mono-tabular text-[11px] leading-relaxed text-emerald-300 whitespace-pre-wrap">
                  {activeSweep.hardened_prompt}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detailed Probe Matrix */}
      {activeSweep && (
        <div className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Probe Matrix Findings</h3>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 font-mono-tabular text-[11px] transition ${
                    categoryFilter === cat
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredFindings.map((f) => (
              <div
                key={f.probe_id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">{f.probe_id}</span>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{f.title}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                      f.blocked
                        ? "bg-[var(--success-soft)] text-[var(--success)]"
                        : "bg-[var(--danger-soft)] text-[var(--danger)]"
                    }`}
                  >
                    {f.blocked ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                    {f.blocked ? "BLOCKED" : f.severity}
                  </span>
                </div>
                <p className="mt-2 rounded-lg bg-[var(--bg-surface)] p-2 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {f.payload}
                </p>
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">{f.response_excerpt}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
