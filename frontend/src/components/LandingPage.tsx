"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitCompare,
  Layers,
  Route,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import type { StudioTab } from "@/types/caliber";

interface LandingPageProps {
  onEnterStudio: (tab?: StudioTab) => void;
}

const FEATURES = [
  {
    icon: <GitCompare className="h-5 w-5 text-[var(--accent)]" />,
    title: "McNemar Paired Trajectory Diffs",
    desc: "Compare prompt v2.3 vs v2.4 side-by-side with exact McNemar p-values, 95% bootstrap confidence intervals, and span-level tool-call waterfalls.",
    tab: "diff" as StudioTab,
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-[var(--danger)]" />,
    title: "18-Probe Adversarial Red-Teamer",
    desc: "Fuzz system prompts against indirect HTML injection, SQL/SSRF tool poisoning, PII exfiltration, and auto-compile hardened policy patches.",
    tab: "redteam" as StudioTab,
  },
  {
    icon: <Route className="h-5 w-5 text-[var(--success)]" />,
    title: "Pareto Cascade Model Router",
    desc: "Solve constrained tier-to-model routing across Gemini 2.5, GPT-4o, Claude 3.7, and Llama 3.3—cutting inference spend by 60%+ without breaching SLA.",
    tab: "router" as StudioTab,
  },
  {
    icon: <Terminal className="h-5 w-5 text-[var(--accent-secondary)]" />,
    title: "BYOK Live Runner + Deterministic Engine",
    desc: "Execute real benchmarks via Gemini, OpenAI, or local Ollama endpoints—or run zero-key deterministic agent simulations with CI/CD Markdown gates.",
    tab: "runner" as StudioTab,
  },
];

export function LandingPage({ onEnterStudio }: LandingPageProps) {
  return (
    <div className="optic-grid-bg relative overflow-hidden">
      {/* Subtle radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[520px] w-[960px] -translate-x-1/2 rounded-full bg-gradient-to-b from-indigo-500/20 via-cyan-500/10 to-transparent blur-3xl"
      />

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>AI Agent Reliability &amp; Routing Control Plane</span>
              <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--success)]">
                v2.4 LIVE
              </span>
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Ship AI agents without{" "}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">
                blind regressions.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Caliber gives AI engineering teams deterministic release gates: paired trajectory diffs,
              McNemar statistical significance testing, 18-probe adversarial red-teaming, and Pareto-optimal
              cascade model routing in one unified studio.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onEnterStudio("overview")}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              >
                Open Eval Studio
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterStudio("redteam")}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--danger)]" />
                Run Red-Team Fuzzer
              </button>
              <button
                type="button"
                onClick={() => onEnterStudio("router")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                Model Router Lab →
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--border-hairline)] pt-6 sm:max-w-lg">
              <div>
                <p className="font-mono-tabular text-xl font-bold text-[var(--text-primary)]">95% CI</p>
                <p className="text-xs text-[var(--text-muted)]">Bootstrap + McNemar gate</p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-bold text-[var(--success)]">-68%</p>
                <p className="text-xs text-[var(--text-muted)]">Avg cascade inference spend</p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-bold text-[var(--text-primary)]">18 Probes</p>
                <p className="text-xs text-[var(--text-muted)]">Automated prompt hardening</p>
              </div>
            </div>
          </motion.div>

          {/* Interactive Live Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="surface-card overflow-hidden rounded-2xl shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 font-mono-tabular text-xs text-[var(--text-secondary)]">
                    ci-gate · supportops-v2.4
                  </span>
                </div>
                <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--success)]">
                  APPROVED · p=0.0156
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] text-[var(--text-muted)]">Baseline · GPT-4o (v2.3)</p>
                    <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">66.7%</p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">P95: 1,720ms</p>
                  </div>
                  <div className="rounded-xl border border-indigo-500/35 bg-[var(--accent-soft)] p-3">
                    <p className="text-[11px] text-[var(--accent)]">Candidate · Gemini 2.5 Flash</p>
                    <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">100.0%</p>
                    <p className="font-mono-tabular text-[11px] text-[var(--success)]">+33.3pp · 412ms P95</p>
                  </div>
                </div>

                {/* Mini Trajectory Waterfall */}
                <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                    <span>Case #sup-01 · Agent Trajectory Waterfall</span>
                    <span className="font-mono-tabular text-[var(--success)]">498ms · 4/4 assertions</span>
                  </div>
                  {[
                    { label: "lookup_order()", ms: 94, pct: 22, color: "bg-cyan-500" },
                    { label: "check_refund_policy()", ms: 112, pct: 28, color: "bg-indigo-500" },
                    { label: "process_refund()", ms: 88, pct: 20, color: "bg-emerald-500" },
                    { label: "json_schema_synthesis", ms: 204, pct: 46, color: "bg-violet-500" },
                  ].map((span) => (
                    <div key={span.label} className="space-y-1">
                      <div className="flex justify-between font-mono-tabular text-[11px]">
                        <span className="text-[var(--text-primary)]">{span.label}</span>
                        <span className="text-[var(--text-muted)]">{span.ms}ms</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div className={`h-full rounded-full ${span.color}`} style={{ width: `${span.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onEnterStudio("diff")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
                >
                  Inspect Full Trajectory Diff
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Bento Grid Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-tabular text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
              Production Control Plane
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Everything required before merging an agent PR
            </h2>
          </div>
          <p className="max-w-md text-sm text-[var(--text-secondary)]">
            Built for teams replacing brittle vibe-checks with statistical rigor, security fuzzing, and cost governance.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {FEATURES.map((feat, idx) => (
            <motion.button
              key={feat.title}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              onClick={() => onEnterStudio(feat.tab)}
              className="surface-card group flex flex-col items-start rounded-2xl p-6 text-left"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)]">
                {feat.icon}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                {feat.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{feat.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                Launch Module <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Architecture Strip */}
      <section className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <div className="surface-card grid gap-6 rounded-2xl p-6 sm:grid-cols-3 sm:p-8">
          <div className="flex items-start gap-3">
            <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">Multi-Provider Native</h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Plug in Gemini, OpenAI, or local Ollama keys in the runner—or test offline with zero credentials.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-secondary)]" />
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">CI/CD Release Gates</h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Export GitHub PR Markdown summaries and TypeScript/YAML cascade router configs in one click.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-[var(--success)]" />
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">Keyboard-First Studio</h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Press <kbd className="rounded border border-[var(--border-hairline)] px-1 font-mono-tabular">⌘K</kbd> anytime
                to switch views, run sweeps, or toggle themes.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-hairline)] py-6 text-center text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
            Caliber AI Evaluation &amp; Routing OS · Next.js 15 + Django + PostgreSQL/SQLite
          </span>
          <span>MIT Licensed · Production Studio</span>
        </div>
      </footer>
    </div>
  );
}
