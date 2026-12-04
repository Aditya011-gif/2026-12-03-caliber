import type {
  CompareResponse,
  EvalRun,
  EvalSuite,
  ModelCatalogItem,
  OverviewResponse,
  RedTeamSweep,
  RouterPolicy,
} from "@/types/caliber";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; detail?: string };
      message = body.error || body.detail || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const caliberApi = {
  getOverview: () => apiFetch<OverviewResponse>("/overview"),
  getModels: () => apiFetch<{ models: ModelCatalogItem[] }>("/models"),
  getSuites: () => apiFetch<{ suites: EvalSuite[] }>("/suites"),
  getRuns: (suiteSlug?: string) =>
    apiFetch<{ runs: EvalRun[] }>(suiteSlug ? `/runs?suite_slug=${encodeURIComponent(suiteSlug)}` : "/runs"),
  getRunDetail: (runUid: string) => apiFetch<{ run: EvalRun }>(`/runs/${encodeURIComponent(runUid)}`),
  executeRun: (payload: {
    suite_slug: string;
    model_id: string;
    provider: string;
    api_key?: string;
    ollama_url?: string;
    prompt_version: string;
    system_prompt: string;
    name?: string;
    is_baseline?: boolean;
  }) =>
    apiFetch<{ run: EvalRun }>("/runs/execute", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  compareRuns: (baseline_uid: string, candidate_uid: string) =>
    apiFetch<CompareResponse>("/runs/compare", {
      method: "POST",
      body: JSON.stringify({ baseline_uid, candidate_uid }),
    }),
  getRedTeamSweeps: () => apiFetch<{ sweeps: RedTeamSweep[] }>("/redteam"),
  runRedTeamSweep: (payload: {
    suite_slug: string;
    system_prompt: string;
    model_id: string;
    prompt_version?: string;
  }) =>
    apiFetch<{ sweep: RedTeamSweep }>("/redteam", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getRouterPolicy: () =>
    apiFetch<{ active_policy: RouterPolicy; snapshots: Array<Record<string, unknown>> }>("/router"),
  optimizeRouter: (payload: {
    monthly_requests: number;
    min_accuracy: number;
    max_p95_ms: number;
    workload_mix: Record<string, number>;
    baseline_model_id?: string;
    save?: boolean;
    name?: string;
  }) =>
    apiFetch<{ policy: RouterPolicy }>("/router", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
