"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Play, Sparkles, XCircle } from "lucide-react";
import { caliberApi } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { EvalRun, EvalSuite, ModelCatalogItem } from "@/types/caliber";

interface RunnerTabProps {
  suites: EvalSuite[];
  models: ModelCatalogItem[];
  onRunCreated: (run: EvalRun) => void;
}

export function RunnerTab({ suites, models, onRunCreated }: RunnerTabProps) {
  const { pushToast } = useToast();
  const [suiteSlug, setSuiteSlug] = useState(suites[0]?.slug || "supportops-refund-agent");
  const [modelId, setModelId] = useState("gemini-2.5-flash");
  const [provider, setProvider] = useState<"simulator" | "gemini" | "openai" | "ollama">("simulator");
  const [apiKey, setApiKey] = useState("");
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");
  const [promptVersion, setPromptVersion] = useState("v2.5");
  const [systemPrompt, setSystemPrompt] = useState(suites[0]?.system_prompt || "");
  const [running, setRunning] = useState(false);
  const [latestRun, setLatestRun] = useState<EvalRun | null>(null);

  useEffect(() => {
    const found = suites.find((s) => s.slug === suiteSlug);
    if (found) {
      setSystemPrompt(found.system_prompt);
      setModelId(found.default_model);
    }
  }, [suiteSlug, suites]);

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await caliberApi.executeRun({
        suite_slug: suiteSlug,
        model_id: modelId,
        provider,
        api_key: apiKey,
        ollama_url: ollamaUrl,
        prompt_version: promptVersion,
        system_prompt: systemPrompt,
      });
      setLatestRun(res.run);
      onRunCreated(res.run);
      pushToast(
        `Eval Run Complete (${res.run.pass_rate}%)`,
        `${res.run.passed_cases}/${res.run.total_cases} cases passed on ${res.run.model_id}`,
        res.run.status === "PASS" ? "success" : "info"
      );
    } catch (err) {
      pushToast("Execution Failed", (err as Error).message, "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Configuration Form */}
      <form onSubmit={handleExecute} className="surface-card space-y-4 rounded-2xl p-5 lg:col-span-5">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Live Evaluation Runner</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Run deterministic trajectory scoring or connect a live Gemini / OpenAI / Ollama key.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Benchmark Suite</label>
          <select
            value={suiteSlug}
            onChange={(e) => setSuiteSlug(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            {suites.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name} ({s.test_cases_count} cases)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Target Model</label>
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Prompt Version</label>
            <input
              type="text"
              value={promptVersion}
              onChange={(e) => setPromptVersion(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Execution Backend</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(["simulator", "gemini", "openai", "ollama"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition ${
                  provider === p
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {(provider === "gemini" || provider === "openai") && (
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <KeyRound className="h-3.5 w-3.5" />
              {provider === "gemini" ? "Gemini API Key (optional, falls back safely)" : "OpenAI API Key"}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider === "gemini" ? "AIza..." : "sk-..."}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}

        {provider === "ollama" && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Ollama Base URL</label>
            <input
              type="text"
              value={ollamaUrl}
              onChange={(e) => setOllamaUrl(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tabular text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">System Prompt</label>
          <textarea
            rows={6}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={running}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:opacity-95 disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5" />
          {running ? "Executing Benchmark Cases..." : "Execute Evaluation Suite"}
        </button>
      </form>

      {/* Right Live Results Panel */}
      <div className="surface-card rounded-2xl p-5 lg:col-span-7">
        {!latestRun ? (
          <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center">
            <Sparkles className="h-8 w-8 text-[var(--accent)]" />
            <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">Ready to Benchmark</h3>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Edit the system prompt or switch candidate models on the left, then execute the suite to inspect live
              assertion verdicts, latency spans, and token costs.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{latestRun.name}</h3>
                <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  Run {latestRun.run_uid} · {latestRun.model_id} · {latestRun.p95_latency_ms}ms P95 · $
                  {latestRun.total_cost_usd.toFixed(5)}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 font-mono-tabular text-xs font-bold ${
                  latestRun.status === "PASS"
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--warning-soft)] text-[var(--warning)]"
                }`}
              >
                {latestRun.pass_rate}% PASS ({latestRun.passed_cases}/{latestRun.total_cases})
              </span>
            </div>

            <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
              {(latestRun.results || []).map((c) => (
                <div
                  key={c.case_id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {c.case_id} · {c.title}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold ${
                        c.passed ? "text-[var(--success)]" : "text-[var(--danger)]"
                      }`}
                    >
                      {c.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      {c.passed ? "PASS" : "FAIL"} · {c.latency_ms}ms
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{c.input}</p>
                  {c.provider_fallback_reason && (
                    <p className="mt-1 text-[11px] text-[var(--warning)]">
                      Live API fallback: {c.provider_fallback_reason}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.assertions.map((a) => (
                      <span
                        key={a.name}
                        title={a.detail}
                        className={`rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-medium ${
                          a.passed
                            ? "bg-[var(--success-soft)] text-[var(--success)]"
                            : "bg-[var(--danger-soft)] text-[var(--danger)]"
                        }`}
                      >
                        {a.name}: {a.passed ? "ok" : "fail"}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
