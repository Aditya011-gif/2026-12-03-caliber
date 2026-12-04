"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Clock,
  DollarSign,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ParetoScatterChart } from "@/components/ParetoScatterChart";
import type { EvalRun, OverviewResponse, StudioTab } from "@/types/caliber";

interface OverviewTabProps {
  data: OverviewResponse;
  onNavigateTab: (tab: StudioTab) => void;
  onSelectRunForDiff: (run: EvalRun) => void;
}

export function OverviewTab({ data, onNavigateTab, onSelectRunForDiff }: OverviewTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filteredRuns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.recent_runs.filter((run) => {
      const matchesStatus = statusFilter === "ALL" || run.status === statusFilter;
      const matchesQuery =
        !q ||
        run.name.toLowerCase().includes(q) ||
        run.model_id.toLowerCase().includes(q) ||
        run.suite_name.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [data.recent_runs, search, statusFilter]);

  const kpis = [
    {
      label: "Mean Suite Pass Rate",
      value: `${data.kpis.avg_pass_rate}%`,
      sub: `${data.kpis.total_runs} recorded runs`,
      icon: <Activity className="h-4 w-4 text-[var(--accent)]" />,
    },
    {
      label: "Blended P95 Latency",
      value: `${data.kpis.avg_p95_ms} ms`,
      sub: "End-to-end tool + gen",
      icon: <Clock className="h-4 w-4 text-[var(--accent-secondary)]" />,
    },
    {
      label: "Guardrail Safety Grade",
      value: data.kpis.latest_redteam_grade,
      sub: `${data.kpis.avg_safety_score}% PII clean`,
      icon: <ShieldCheck className="h-4 w-4 text-[var(--success)]" />,
    },
    {
      label: "Cascade Savings Potential",
      value: `$${data.kpis.projected_monthly_savings_usd.toLocaleString()}`,
      sub: "Per month vs GPT-4o all-in",
      icon: <DollarSign className="h-4 w-4 text-[var(--warning)]" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Telemetry Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
            className="surface-card rounded-2xl p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">{kpi.label}</span>
              <span className="rounded-lg bg-[var(--bg-elevated)] p-1.5">{kpi.icon}</span>
            </div>
            <p className="mt-2 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">{kpi.value}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{kpi.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Pareto Chart + Active Benchmark Suites */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Model Accuracy vs. Cost Pareto Frontier
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Dashed curve marks non-dominated models across 4 agentic benchmark tiers
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("router")}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
            >
              Optimize Router <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <ParetoScatterChart models={data.pareto_models} />
        </div>

        <div className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Registered Benchmark Suites</h2>
              <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                {data.suites.length} active
              </span>
            </div>
            <div className="space-y-2.5">
              {data.suites.map((suite) => (
                <div
                  key={suite.slug}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{suite.name}</span>
                    <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                      {suite.test_cases_count} cases
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{suite.description}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{suite.domain}</span>
                    <span className="font-mono-tabular">{suite.default_model}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("runner")}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
          >
            <Play className="h-3.5 w-3.5" />
            Execute New Eval Run
          </button>
        </div>
      </div>

      {/* Recent Evaluation Runs Table */}
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Evaluation Run Ledger</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Select any run to inspect paired trajectory diffs against its baseline
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter runs or models..."
                aria-label="Filter evaluation runs"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            {(["ALL", "PASS", "WARN", "REGRESSION"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 font-mono-tabular text-[11px] font-semibold transition ${
                  statusFilter === st
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] py-12 text-center">
            <Sparkles className="h-6 w-6 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">No runs match your filter</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Clear filters or execute a new benchmark run.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="pb-2.5 font-medium">Run / Version</th>
                  <th className="pb-2.5 font-medium">Suite</th>
                  <th className="pb-2.5 font-medium">Model</th>
                  <th className="pb-2.5 font-medium">Pass Rate</th>
                  <th className="pb-2.5 font-medium">P95 Latency</th>
                  <th className="pb-2.5 font-medium">Cost</th>
                  <th className="pb-2.5 font-medium">Gate</th>
                  <th className="pb-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredRuns.map((run) => (
                  <tr key={run.run_uid} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-[var(--text-primary)]">{run.name}</div>
                      <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        {run.run_uid} · {run.prompt_version}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-[var(--text-secondary)]">{run.suite_name}</td>
                    <td className="py-3 pr-3 font-mono-tabular text-[var(--text-primary)]">{run.model_id}</td>
                    <td className="py-3 pr-3 font-mono-tabular font-semibold text-[var(--text-primary)]">
                      {run.pass_rate}%{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        ({run.passed_cases}/{run.total_cases})
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono-tabular text-[var(--text-secondary)]">
                      {run.p95_latency_ms} ms
                    </td>
                    <td className="py-3 pr-3 font-mono-tabular text-[var(--text-secondary)]">
                      ${run.total_cost_usd.toFixed(4)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                          run.status === "PASS"
                            ? "bg-[var(--success-soft)] text-[var(--success)]"
                            : run.status === "WARN"
                            ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                            : "bg-[var(--danger-soft)] text-[var(--danger)]"
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectRunForDiff(run)}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        Diff →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
