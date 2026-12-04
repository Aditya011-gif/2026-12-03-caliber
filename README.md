# Caliber — AI Agent Evaluation, Trajectory Diffing & Model Routing OS

> **Ship production AI agents without blind regressions: McNemar paired statistical release gates, span-level tool-call trajectory diffs, 18-probe adversarial red-teaming, and Pareto-optimal cascade model routing.**

[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000.svg)](https://nextjs.org/)
[![Django 6](https://img.shields.io/badge/Django-6.1-092E20.svg)](https://www.djangoproject.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB.svg)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

---

## Project Overview

Engineering teams shipping multi-step AI agents and RAG pipelines routinely edit a system prompt or swap a foundation model (`gpt-4o` → `gemini-2.5-flash` → `claude-3-7-sonnet`) only to discover silent tool-call regressions, malformed JSON payloads, or spiraling inference bills in production.

**Caliber** replaces brittle manual prompt checks with a startup-grade reliability and routing control plane:

- **McNemar Paired Release Gate & Trajectory Diffing**: Compares baseline vs. candidate runs across shared cases using exact **McNemar's paired test**, **95% bootstrap confidence intervals**, span-level agent waterfall inspection, and unified output/prompt diffs with 1-click GitHub PR Markdown export.
- **Multi-Assertion Deterministic Evaluator**: Validates JSON schemas (including fenced payloads), ordered tool-call subsequences, PII/secret leakage (`sk-`, `AIza`, SSNs, JWTs, DB URIs), TF-IDF cosine semantic grounding, and latency SLA budgets.
- **18-Probe Adversarial Red-Team Fuzzer**: Audits system prompts against indirect HTML injection, cross-tenant PII exfiltration, SQL/SSRF tool poisoning, JSON schema breakage, policy bypass, and hallucination bait—then compiles an auto-hardened prompt patch.
- **Pareto Frontier & Cascade Model Router**: Plots 2D cost-vs-accuracy Pareto optimality across 7 models and solves constrained workload routing across intent tiers (`classification`, `extraction`, `tool_use`, `reasoning`) with copy-ready TypeScript SDK and YAML policies.
- **BYOK Live AI Execution + Zero-Key Simulator**: Connects directly to **Google Gemini**, **OpenAI**, or **local Ollama** endpoints when keys are provided, and runs deterministically out-of-the-box with zero external credentials.

---

## Architecture

```mermaid
flowchart LR
    UI["Next.js 15 + Tailwind v4 + Framer Motion"] -->|"REST JSON (/api/*)"| API["Django 6 + DRF Gateway"]
    API --> EVAL["Deterministic Assertions & Trajectory Scorer"]
    API --> STATS["McNemar Gate + Bootstrap CI + Pareto Router"]
    API --> RT["18-Probe Adversarial Fuzzer & Patch Compiler"]
    API --> AI["Unified Provider Adapter (Gemini / OpenAI / Ollama / Simulator)"]
    API --> DB[("PostgreSQL 16 (Docker) / SQLite (Local & Vercel)")]
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Backend** | Django 6.1, Django REST Framework, Python 3.12, HTTPX, WhiteNoise |
| **Database** | PostgreSQL 16 (Docker Compose) / SQLite zero-config fallback |
| **AI Providers** | Google Gemini REST API, OpenAI Chat Completions, Local Ollama, Deterministic Simulator |
| **Testing & Lint** | `pytest`, `pytest-django`, `ruff`, `tsc --noEmit`, `eslint` |
| **Deployment** | Vercel (Static Export + Python WSGI Serverless), Docker & Docker Compose, GitHub Actions CI |

---

## Folder Structure

```text
2026-12-03-caliber/
├── api/
│   └── index.py                  # Vercel Python WSGI entrypoint
├── backend/
│   ├── caliber_project/          # Django settings, URLs, WSGI
│   ├── evals/
│   │   ├── domain/
│   │   │   ├── assertions.py     # JSON schema, tool sequence, PII & cosine evaluators
│   │   │   ├── models_catalog.py # 7-model cost, latency & tier accuracy catalog
│   │   │   ├── providers.py      # Gemini, OpenAI, Ollama & deterministic simulator
│   │   │   ├── redteam.py        # 18 adversarial probes & prompt-hardening compiler
│   │   │   ├── seeds.py          # 4 enterprise benchmark suites + initial runs
│   │   │   └── statistics.py     # McNemar test, bootstrap CI, Pareto & cascade solver
│   │   ├── migrations/
│   │   ├── middleware.py         # Idempotent cold-start migrate + seed bootstrap
│   │   ├── models.py             # EvalSuite, EvalRun, RedTeamSweep, RouterPolicySnapshot
│   │   ├── tests.py              # Unit + Django REST API integration suite
│   │   ├── urls.py
│   │   └── views.py
│   ├── manage.py
│   └── pytest.ini
├── frontend/
│   ├── src/
│   │   ├── app/                  # App Router layout, globals.css, main Studio page
│   │   ├── components/           # LandingPage, OverviewTab, DiffTab, RunnerTab, RedTeamTab, RouterTab, CommandPalette
│   │   ├── lib/api.ts            # Typed REST API client
│   │   └── types/caliber.ts      # Shared TypeScript interfaces
│   ├── next.config.ts
│   └── package.json
├── docs/
│   └── ci-workflow.yml           # GitHub Actions backend + frontend CI template
├── Dockerfile
├── docker-compose.yml
├── vercel.json
├── requirements.txt
├── .env.example
├── CHANGELOG.md
└── LICENSE
```

---

## Installation & Local Development

### 1. Backend (Django + Python 3.12)

```bash
python -m venv .venv
# Windows: .\.venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate

pip install -r backend/requirements-dev.txt
cd backend
python manage.py migrate
python manage.py runserver 8000
```

### 2. Frontend (Next.js 15)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Next.js automatically proxies `/api/*` requests to Django on port `8000`.

### 3. Docker Compose (Full Stack + PostgreSQL 16 + Redis 7)

```bash
docker compose up --build
```

---

## API Documentation

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health, DB engine, and active entity counts |
| `GET` | `/api/overview` | Telemetry KPIs, Pareto-optimal frontier models, suites & recent runs |
| `GET` | `/api/models` | Full LLM catalog with pricing, latency percentiles, and tier accuracy |
| `GET / POST` | `/api/suites` | List benchmark suites or register a custom evaluation suite |
| `GET` | `/api/runs` | List evaluation runs (filterable by `?suite_slug=`) |
| `GET` | `/api/runs/<run_uid>` | Detailed run metrics, span trajectories, and assertion verdicts |
| `POST` | `/api/runs/execute` | Execute a suite via `simulator`, `gemini`, `openai`, or `ollama` |
| `POST` | `/api/runs/compare` | Paired comparison returning McNemar p-value, 95% CI, diffs & PR Markdown |
| `GET / POST` | `/api/redteam` | List sweeps or run an 18-probe adversarial sweep + compile prompt patch |
| `GET / POST` | `/api/router` | Solve constrained cascade routing policy and export TypeScript / YAML |

---

## Verification & Testing

```bash
# Backend lint + tests
cd backend
ruff check .
pytest -v

# Frontend typecheck, lint, and production build
cd frontend
npm run typecheck
npm run lint
npm run build
```

---

## Deployment

### Vercel (Frontend Static Export + Python Serverless Django)

The repository includes `vercel.json` and `api/index.py` configured for zero-config Vercel deployment:

```bash
vercel --prod
```

---

## Future Roadmap

- GitHub App webhook integration to automatically post McNemar CI Gate comments on every pull request modifying prompt templates.
- OpenTelemetry OTLP ingest endpoint to replay real production agent traces directly into Caliber benchmark suites.
- Custom Python/TypeScript judge plug-ins and embedding-based RAG faithfulness scoring.
