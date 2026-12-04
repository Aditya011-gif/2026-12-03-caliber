"use client";

import React, { useMemo, useState } from "react";
import type { ParetoModel } from "@/types/caliber";

export function ParetoScatterChart({ models }: { models: ParetoModel[] }) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const width = 640;
  const height = 270;
  const pad = { top: 24, right: 28, bottom: 42, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { maxCost, minAcc, maxAcc, frontierPoints } = useMemo(() => {
    const costs = models.map((m) => m.cost_per_1k);
    const accs = models.map((m) => m.accuracy_pct);
    const maxC = Math.max(8, Math.ceil(Math.max(...costs, 1) * 1.12));
    const minA = Math.floor(Math.min(...accs, 88) - 1.5);
    const maxA = Math.min(100, Math.ceil(Math.max(...accs, 98) + 1));
    const optimal = models
      .filter((m) => m.is_pareto_optimal)
      .sort((a, b) => a.cost_per_1k - b.cost_per_1k);
    return { maxCost: maxC, minAcc: minA, maxAcc: maxA, frontierPoints: optimal };
  }, [models]);

  const xScale = (cost: number) => pad.left + (cost / maxCost) * plotW;
  const yScale = (acc: number) => pad.top + ((maxAcc - acc) / Math.max(1, maxAcc - minAcc)) * plotH;

  const polyline = frontierPoints.map((p) => `${xScale(p.cost_per_1k)},${yScale(p.accuracy_pct)}`).join(" ");
  const hovered = models.find((m) => m.model_id === hoveredId) || null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full select-none overflow-visible"
        role="img"
        aria-label="Cost versus accuracy Pareto frontier scatter chart"
      >
        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const accVal = minAcc + t * (maxAcc - minAcc);
          const y = yScale(accVal);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="var(--border-hairline)"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[var(--text-muted)] font-mono-tabular text-[10px]"
              >
                {accVal.toFixed(1)}%
              </text>
            </g>
          );
        })}

        {/* Vertical cost ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const c = t * maxCost;
          const x = xScale(c);
          return (
            <text
              key={t}
              x={x}
              y={height - 14}
              textAnchor="middle"
              className="fill-[var(--text-muted)] font-mono-tabular text-[10px]"
            >
              ${c.toFixed(1)}
            </text>
          );
        })}

        {/* Axis labels */}
        <text
          x={pad.left + plotW / 2}
          y={height - 1}
          textAnchor="middle"
          className="fill-[var(--text-secondary)] text-[10px] font-medium"
        >
          Blended Cost per 1,000 Agent Requests (USD)
        </text>

        {/* Pareto frontier curve */}
        {frontierPoints.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeDasharray="5 4"
            points={polyline}
          />
        )}

        {/* Scatter nodes */}
        {models.map((m) => {
          const cx = xScale(m.cost_per_1k);
          const cy = yScale(m.accuracy_pct);
          const active = hoveredId === m.model_id;
          return (
            <g
              key={m.model_id}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredId(m.model_id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {m.is_pareto_optimal && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 13 : 10}
                  fill="var(--accent-soft)"
                  className="transition-all duration-150"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={active ? 6.5 : 5}
                fill={m.is_pareto_optimal ? "var(--accent)" : "var(--text-muted)"}
                stroke="var(--bg-surface)"
                strokeWidth="1.5"
              />
              <text
                x={cx + 8}
                y={cy - 6}
                className={`text-[10px] font-medium ${
                  m.is_pareto_optimal ? "fill-[var(--text-primary)]" : "fill-[var(--text-muted)]"
                }`}
              >
                {m.display_name.replace(" (Ollama / vLLM)", "")}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="glass-panel mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-xs">
          <div>
            <span className="font-semibold text-[var(--text-primary)]">{hovered.display_name}</span>
            <span className="ml-2 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">
              {hovered.is_pareto_optimal ? "Pareto Optimal" : "Dominated"}
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono-tabular text-[var(--text-secondary)]">
            <span>Accuracy: {hovered.accuracy_pct}%</span>
            <span>Cost/1k: ${hovered.cost_per_1k.toFixed(2)}</span>
            <span>P95: {hovered.p95_latency_ms}ms</span>
          </div>
        </div>
      )}
    </div>
  );
}
