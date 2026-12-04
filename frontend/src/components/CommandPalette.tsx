"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  GitCompare,
  Play,
  Route,
  Search,
  ShieldAlert,
  Sparkles,
  SunMoon,
} from "lucide-react";
import type { StudioTab } from "@/types/caliber";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tab: StudioTab) => void;
  onGoLanding: () => void;
  onToggleTheme: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigateTab,
  onGoLanding,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: "overview",
        label: "Go to Telemetry Overview & Pareto Frontier",
        hint: "Tab 1",
        icon: <Activity className="h-4 w-4 text-[var(--accent)]" />,
        action: () => onNavigateTab("overview"),
      },
      {
        id: "diff",
        label: "Open Trajectory Diff & McNemar Gate",
        hint: "Tab 2",
        icon: <GitCompare className="h-4 w-4 text-[var(--accent-secondary)]" />,
        action: () => onNavigateTab("diff"),
      },
      {
        id: "runner",
        label: "Launch Live Eval Runner (Gemini / OpenAI / Ollama)",
        hint: "Tab 3",
        icon: <Play className="h-4 w-4 text-[var(--success)]" />,
        action: () => onNavigateTab("runner"),
      },
      {
        id: "redteam",
        label: "Run 18-Probe Adversarial Red-Team Sweep",
        hint: "Tab 4",
        icon: <ShieldAlert className="h-4 w-4 text-[var(--danger)]" />,
        action: () => onNavigateTab("redteam"),
      },
      {
        id: "router",
        label: "Optimize Smart Cascade Model Router",
        hint: "Tab 5",
        icon: <Route className="h-4 w-4 text-[var(--warning)]" />,
        action: () => onNavigateTab("router"),
      },
      {
        id: "theme",
        label: "Toggle Carbon Dark / Porcelain Light Theme",
        hint: "Shortcut T",
        icon: <SunMoon className="h-4 w-4 text-[var(--text-secondary)]" />,
        action: onToggleTheme,
      },
      {
        id: "landing",
        label: "Return to Product Overview Page",
        hint: "Home",
        icon: <Sparkles className="h-4 w-4 text-[var(--accent)]" />,
        action: onGoLanding,
      },
    ],
    [onGoLanding, onNavigateTab, onToggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-24 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="surface-card w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace view, run red-team, toggle theme..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--text-muted)]">No matching commands.</p>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      idx === activeIndex
                        ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{item.hint}</span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
