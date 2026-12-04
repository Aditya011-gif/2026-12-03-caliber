"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Copy, GitCompare, ShieldAlert, XCircle } from "lucide-react";
import { caliberApi } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { CompareResponse, EvalRun } from "@/types/caliber";

interface DiffTabProps {
  runs: EvalRun[];
  preferredCandidateUid?: string;
}

export function DiffTab({ runs, preferredCandidateUid }: DiffTabProps) {
  const { pushToast } = useToast();
  const [baselineUid, setBaselineUid] = useState<string>("");
  const [candidateUid, setCandidateUid] = useState<string>("");
  const [comparison, setComparison] = useState<CompareResponse | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  // Pick sensible default pair (prefer two runs from same suite)
  useEffect(() => {
    if (!runs.length) return;
    if (preferredCandidateUid) {
      const cand = runs.find((r) => r.run_uid === preferredCandidateUid);
      if (cand) {
        const sameSuite = runs.filter((r) => r.suite_slug === cand.suite_slug);
        const base = sameSuite.find((r) => r.is_baseline && r.run_uid !== cand.run_uid) || sameSuite[sameSuite.length - 1] || cand;
        setCandidateUid(cand.run_uid);
        setBaselineUid(base.run_uid);
        return;
      }
    }
    if (!baselineUid || !candidateUid) {
      const supportRuns = runs.filter((r) => r.suite_slug === "supportops-refund-agent");
      if (supportRuns.length >= 2) {
        setCandidateUid(supportRuns[0].run_uid);
        setBaselineUid(supportRuns[supportRuns.length - 1].run_uid);
      } else if (runs.length >= 2) {
        setCandidateUid(runs[0].run_uid);
        setBaselineUid(runs[1].run_uid);
      } else {
        setCandidateUid(runs[0].run_uid);
        setBaselineUid(runs[0].run_uid);
      }
    }
  }, [baselineUid, candidateUid, preferredCandidateUid, runs]);

  useEffect(() => {
    if (!baselineUid || !candidateUid) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    caliberApi
      .compareRuns(baselineUid, candidateUid)
      .then((res) => {
        if (cancelled) return;
        setComparison(res);
        if (res.case_diffs.length > 0) {
          setSelectedCaseId(res.case_diffs[0].case_id);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [baselineUid, candidateUid]);

  const activeCase = useMemo(
    () => comparison?.case_diffs.find((c) => c.case_id === selectedCaseId) || comparison?.case_diffs[0] || null,
    [comparison, selectedCaseId]
  );

  const copyCiReport = async () => {
    if (!comparison) return;
    try {
      await navigator.clipboard.writeText(comparison.ci_markdown);
      pushToast("Copied CI Gate Markdown", "Ready to paste into your GitHub Pull Request comment.", "success");
    } catch {
      pushToast("Clipboard unavailable", "Copy manually from the preview.", "error");
    }
  };

  if (!runs.length) {
    return (
      <div className="surface-card rounded-2xl p-12 text-center">
        <GitCompare className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
        <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">No evaluation runs found</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">Execute a benchmark run first to compare trajectories.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Run Pair Selector */}
      <div className="surface-card flex flex-wrap items-end justify-between gap-4 rounded-2xl p-5">
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Baseline Run (Control)
            </label>
            <select
              value={baselineUid}
              onChange={(e) => setBaselineUid(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {runs.map((r) => (
                <option key={r.run_uid} value={r.run_uid}>
                  {r.name} · {r.model_id} ({r.pass_rate}%)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Candidate Run (Treatment)
            </label>
            <select
              value={candidateUid}
              onChange={(e) => setCandidateUid(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {runs.map((r) => (
                <option key={r.run_uid} value={r.run_uid}>
                  {r.name} · {r.model_id} ({r.pass_rate}%)
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={copyCiReport}
          disabled={!comparison}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy PR Gate Markdown
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-4 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface-card h-24 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
          ))}
        </div>
      )}

      {comparison && !loading && (
        <>
          {/* Statistical Significance Gate Banner */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-3 py-1 font-mono-tabular text-xs font-bold ${
                      comparison.mcnemar.verdict.startsWith("APPROVED")
                        ? "bg-[var(--success-soft)] text-[var(--success)]"
                        : comparison.mcnemar.verdict === "BLOCKED_REGRESSION"
                        ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                        : "bg-[var(--warning-soft)] text-[var(--warning)]"
                    }`}
                  >
                    {comparison.mcnemar.verdict}
                  </span>
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    McNemar p-value = {comparison.mcnemar.p_value} · 95% Bootstrap CI [
                    {comparison.bootstrap_ci.ci_low_pp >= 0 ? "+" : ""}
                    {comparison.bootstrap_ci.ci_low_pp}, {comparison.bootstrap_ci.ci_high_pp >= 0 ? "+" : ""}
                    {comparison.bootstrap_ci.ci_high_pp}] pp
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Paired comparison across {comparison.mcnemar.total_paired} shared benchmark cases:{" "}
                  <strong className="text-[var(--success)]">+{comparison.mcnemar.improved} improved</strong>,{" "}
                  <strong className="text-[var(--danger)]">-{comparison.mcnemar.regressed} regressed</strong>,{" "}
                  {comparison.mcnemar.both_pass} stable pass.
                </p>
              </div>
              <div className="flex items-center gap-6 font-mono-tabular">
                <div className="text-right">
                  <p className="text-[11px] text-[var(--text-muted)]">Pass Delta</p>
                  <p
                    className={`text-xl font-bold ${
                      comparison.bootstrap_ci.mean_delta_pp >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
                    }`}
                  >
                    {comparison.bootstrap_ci.mean_delta_pp >= 0 ? "+" : ""}
                    {comparison.bootstrap_ci.mean_delta_pp} pp
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[var(--text-muted)]">P95 Latency</p>
                  <p className="text-xl font-bold text-[var(--text-primary)]">
                    {comparison.candidate.p95_latency_ms}ms
                  </p>
                </div>
              </div>
            </div>
          </div>

          {comparison.case_diffs.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center text-xs text-[var(--text-secondary)]">
              <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-[var(--warning)]" />
              Selected runs belong to different benchmark suites and share no paired case IDs. Pick two runs from the same
              suite to inspect trajectory diffs.
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Case Selector List */}
              <div className="surface-card rounded-2xl p-4 lg:col-span-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Paired Cases ({comparison.case_diffs.length})
                </h3>
                <div className="space-y-2">
                  {comparison.case_diffs.map((c) => {
                    const active = activeCase?.case_id === c.case_id;
                    return (
                      <button
                        key={c.case_id}
                        type="button"
                        onClick={() => setSelectedCaseId(c.case_id)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">{c.case_id}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                              c.outcome_change === "IMPROVED"
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : c.outcome_change === "REGRESSED"
                                ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                : c.outcome_change === "BOTH_PASS"
                                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "bg-[var(--warning-soft)] text-[var(--warning)]"
                            }`}
                          >
                            {c.outcome_change}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[var(--text-primary)]">{c.title}</p>
                        <p className="mt-1 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          Δ Latency: {c.latency_delta_ms >= 0 ? "+" : ""}
                          {c.latency_delta_ms}ms
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Case Side-by-Side Trajectory & Output Diff */}
              {activeCase && (
                <div className="surface-card space-y-5 rounded-2xl p-5 lg:col-span-8">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {activeCase.case_id} · {activeCase.title}
                      </h3>
                      <span className="rounded-md bg-[var(--bg-elevated)] px-2.5 py-1 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                        tier: {activeCase.tier}
                      </span>
                    </div>
                    <p className="mt-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">Input: </span>
                      {activeCase.input}
                    </p>
                  </div>

                  {/* Side-by-side Trajectory Waterfalls */}
                  <div className="grid gap-4 md:grid-cols-2">
                    {[
                      { label: `Baseline (${comparison.baseline.prompt_version})`, item: activeCase.baseline },
                      { label: `Candidate (${comparison.candidate.prompt_version})`, item: activeCase.candidate },
                    ].map(({ label, item }) => (
                      <div
                        key={label}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">{label}</span>
                          <span
                            className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold ${
                              item.passed ? "text-[var(--success)]" : "text-[var(--danger)]"
                            }`}
                          >
                            {item.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                            {item.passed ? "PASS" : "FAIL"} · {item.latency_ms}ms
                          </span>
                        </div>
                        <div className="space-y-2">
                          {item.trajectory.map((sp) => (
                            <div key={sp.span_id} className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px]">
                              <div className="flex items-center justify-between font-mono-tabular">
                                <span className="font-medium text-[var(--text-primary)]">{sp.label}</span>
                                <span className="text-[var(--text-muted)]">
                                  {sp.duration_ms}ms · {sp.tokens}t
                                </span>
                              </div>
                              {sp.observation && (
                                <p className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">{sp.observation}</p>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 space-y-1 border-t border-[var(--border-hairline)] pt-2.5">
                          {item.assertions.map((a) => (
                            <div key={a.name} className="flex items-center justify-between text-[11px]">
                              <span className="font-mono-tabular text-[var(--text-secondary)]">{a.name}</span>
                              <span
                                className={`font-mono-tabular font-semibold ${
                                  a.passed ? "text-[var(--success)]" : "text-[var(--danger)]"
                                }`}
                              >
                                {a.passed ? "PASS" : "FAIL"} ({a.score})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Unified Output Diff */}
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Unified Output Diff
                    </h4>
                    <pre className="max-h-60 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[#0b0d14] p-3.5 font-mono-tabular text-[11px] leading-relaxed text-slate-200">
                      {activeCase.unified_diff.length > 0
                        ? activeCase.unified_diff.map((line, i) => (
                            <div
                              key={i}
                              className={
                                line.startsWith("+") && !line.startsWith("+++")
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : line.startsWith("-") && !line.startsWith("---")
                                  ? "bg-rose-500/15 text-rose-300"
                                  : "text-slate-400"
                              }
                            >
                              {line}
                            </div>
                          ))
                        : activeCase.candidate.output_text}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
