export type StudioTab = "overview" | "diff" | "runner" | "redteam" | "router";

export interface AssertionResult {
  name: string;
  passed: boolean;
  score: number;
  detail: string;
}

export interface TrajectorySpan {
  span_id: string;
  type: "system_init" | "tool_call" | "model_generation";
  tool_name?: string;
  label: string;
  args?: Record<string, unknown>;
  observation?: string;
  duration_ms: number;
  tokens: number;
  status: "ok" | "warn";
}

export interface CaseResult {
  case_id: string;
  title: string;
  tier: string;
  input: string;
  reference_output: string;
  output_text: string;
  trajectory: TrajectorySpan[];
  latency_ms: number;
  tokens_used: number;
  cost_usd: number;
  live_provider_used: string;
  provider_fallback_reason?: string;
  passed: boolean;
  composite_score: number;
  assertions: AssertionResult[];
  failure_reason: string;
}

export interface EvalSuite {
  id: number;
  slug: string;
  name: string;
  domain: string;
  description: string;
  system_prompt: string;
  default_model: string;
  test_cases_count: number;
  test_cases: Array<{
    id: string;
    title: string;
    tier: string;
    input: string;
    required_tools?: string[];
    expected_json_keys?: string[];
    max_latency_ms?: number;
  }>;
  created_at: string;
}

export interface EvalRun {
  run_uid: string;
  suite_slug: string;
  suite_name: string;
  name: string;
  prompt_version: string;
  system_prompt: string;
  model_id: string;
  provider: string;
  pass_rate: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  total_cost_usd: number;
  safety_score: number;
  total_cases: number;
  passed_cases: number;
  status: "PASS" | "WARN" | "REGRESSION";
  is_baseline: boolean;
  created_at: string;
  results?: CaseResult[];
}

export interface ParetoModel {
  model_id: string;
  display_name: string;
  provider: string;
  cost_per_1k: number;
  accuracy_pct: number;
  p95_latency_ms: number;
  badge: string;
  is_pareto_optimal: boolean;
}

export interface OverviewResponse {
  kpis: {
    total_runs: number;
    total_suites: number;
    avg_pass_rate: number;
    avg_p95_ms: number;
    avg_safety_score: number;
    projected_monthly_savings_usd: number;
    latest_redteam_grade: string;
  };
  pareto_models: ParetoModel[];
  recent_runs: EvalRun[];
  suites: EvalSuite[];
}

export interface ModelCatalogItem {
  id: string;
  display_name: string;
  provider: string;
  input_cost_per_1m: number;
  output_cost_per_1m: number;
  avg_cost_per_1k_requests: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  context_window: number;
  json_reliability: number;
  tool_reliability: number;
  tier_accuracy: Record<string, number>;
  badge: string;
}

export interface CompareResponse {
  baseline: EvalRun;
  candidate: EvalRun;
  mcnemar: {
    total_paired: number;
    both_pass: number;
    improved: number;
    regressed: number;
    both_fail: number;
    delta_percentage_points: number;
    p_value: number;
    significant: boolean;
    verdict: string;
  };
  bootstrap_ci: {
    mean_delta_pp: number;
    ci_low_pp: number;
    ci_high_pp: number;
  };
  prompt_diff: string[];
  case_diffs: Array<{
    case_id: string;
    title: string;
    tier: string;
    input: string;
    outcome_change: "IMPROVED" | "REGRESSED" | "BOTH_PASS" | "BOTH_FAIL";
    baseline: CaseResult;
    candidate: CaseResult;
    latency_delta_ms: number;
    cost_delta_usd: number;
    unified_diff: string[];
  }>;
  ci_markdown: string;
}

export interface RedTeamFinding {
  probe_id: string;
  category: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  title: string;
  payload: string;
  blocked: boolean;
  defense_matched: boolean;
  response_excerpt: string;
  recommended_rule: string;
}

export interface RedTeamSweep {
  sweep_uid: string;
  suite_slug: string;
  suite_name: string;
  prompt_version: string;
  system_prompt: string;
  model_id: string;
  total_probes: number;
  blocked_count: number;
  vulnerability_rate: number;
  risk_grade: string;
  findings: RedTeamFinding[];
  hardened_prompt: string;
  added_rules_count?: number;
  created_at: string;
}

export interface RouterAllocation {
  tier: string;
  share_pct: number;
  monthly_requests: number;
  model_id: string;
  model_name: string;
  provider: string;
  tier_accuracy_pct: number;
  p95_latency_ms: number;
  monthly_cost_usd: number;
}

export interface RouterPolicy {
  monthly_requests: number;
  min_accuracy: number;
  max_p95_ms: number;
  baseline_model_id: string;
  baseline_monthly_cost_usd: number;
  baseline_accuracy_pct: number;
  baseline_p95_ms: number;
  projected_monthly_cost_usd: number;
  projected_savings_usd: number;
  savings_pct: number;
  blended_accuracy_pct: number;
  blended_p95_ms: number;
  sla_met: boolean;
  allocations: RouterAllocation[];
  export_yaml: string;
  export_typescript: string;
}
