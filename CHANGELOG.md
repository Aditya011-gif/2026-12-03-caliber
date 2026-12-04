# Changelog

All notable changes to **Caliber** are documented in this file.

## [1.0.0] - 2026-12-03

### Added
- **Django 6 + DRF Evaluation Engine (`backend/evals`)**:
  - Deterministic assertion suite (`json_schema`, `tool_sequence`, `pii_guardrail`, `semantic_grounding`, `latency_sla`).
  - Exact **McNemar's Paired Test** and **1,000-resample Bootstrap 95% Confidence Interval** release gate.
  - 2D **Pareto Frontier Solver** and **Constrained Cascade Model Router** generating TypeScript SDK and YAML policies.
  - **18-Probe Adversarial Red-Team Fuzzer** across 6 attack categories with automated system-prompt hardening patch compilation.
  - Unified **BYOK Live AI Runner** supporting **Google Gemini**, **OpenAI**, and **local Ollama** alongside a zero-key deterministic trajectory simulator.
- **Next.js 15 Optic Studio UI (`frontend/`)**:
  - Startup landing page with live trajectory preview, bento capability matrix, Carbon Dark / Porcelain Light themes, and `⌘K` Command Palette.
  - Five interactive Studio views: Telemetry Overview & Pareto Chart, Side-by-Side Trajectory Diff & McNemar Gate, Live Runner, Red-Team Fuzzer, and Cascade Model Router.
- **DevOps & Cloud Deployment**:
  - `Dockerfile`, `docker-compose.yml` (PostgreSQL 16 + Redis 7), GitHub Actions CI, and Vercel Serverless (`api/index.py` + `frontend/out`).
