"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  GitCompare,
  Home,
  Menu,
  Moon,
  Play,
  RefreshCw,
  Route,
  Search,
  ShieldAlert,
  Sun,
  X,
} from "lucide-react";
import { CaliberLogo } from "@/components/CaliberLogo";
import { CommandPalette } from "@/components/CommandPalette";
import { DiffTab } from "@/components/DiffTab";
import { LandingPage } from "@/components/LandingPage";
import { OverviewTab } from "@/components/OverviewTab";
import { RedTeamTab } from "@/components/RedTeamTab";
import { RouterTab } from "@/components/RouterTab";
import { RunnerTab } from "@/components/RunnerTab";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";
import { caliberApi } from "@/lib/api";
import type { EvalRun, ModelCatalogItem, OverviewResponse, StudioTab } from "@/types/caliber";

const NAV_TABS: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
  { id: "overview", label: "Overview", icon: <Activity className="h-3.5 w-3.5" /> },
  { id: "diff", label: "Trajectory Diff", icon: <GitCompare className="h-3.5 w-3.5" /> },
  { id: "runner", label: "Live Runner", icon: <Play className="h-3.5 w-3.5" /> },
  { id: "redteam", label: "Red-Team", icon: <ShieldAlert className="h-3.5 w-3.5" /> },
  { id: "router", label: "Model Router", icon: <Route className="h-3.5 w-3.5" /> },
];

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();

  const [mode, setMode] = useState<"landing" | "studio">("landing");
  const [activeTab, setActiveTab] = useState<StudioTab>("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [models, setModels] = useState<ModelCatalogItem[]>([]);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [preferredCandidateUid, setPreferredCandidateUid] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, modRes, runRes] = await Promise.all([
        caliberApi.getOverview(),
        caliberApi.getModels(),
        caliberApi.getRuns(),
      ]);
      setOverview(ov);
      setModels(modRes.models);
      setRuns(runRes.runs);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Global keyboard shortcuts: Cmd/Ctrl+K for Command Palette, T for theme
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (!isInput && e.key.toLowerCase() === "t" && !e.metaKey && !e.ctrlKey) {
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme]);

  const enterStudio = (tab: StudioTab = "overview") => {
    setMode("studio");
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleRunCreated = (run: EvalRun) => {
    setRuns((prev) => [run, ...prev]);
    setPreferredCandidateUid(run.run_uid);
    void caliberApi.getOverview().then(setOverview).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Glass Header */}
      <header className="glass-panel sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode("landing")}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <CaliberLogo className="h-8 w-8" />
              <div>
                <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">Caliber</span>
                <span className="ml-2 hidden rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--text-muted)] sm:inline-block">
                  EVAL OS
                </span>
              </div>
            </button>

            {mode === "studio" && (
              <nav aria-label="Studio sections" className="ml-4 hidden items-center gap-1 lg:flex">
                {NAV_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activeTab === t.id
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="hidden items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Command</span>
              <kbd className="rounded border border-[var(--border-hairline)] px-1 font-mono-tabular text-[10px]">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                toggleTheme();
                pushToast(
                  `Switched to ${theme === "dark" ? "Porcelain Light" : "Carbon Dark"} theme`,
                  undefined,
                  "info"
                );
              }}
              aria-label="Toggle dark and light mode"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {mode === "landing" ? (
              <button
                type="button"
                onClick={() => enterStudio("overview")}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                Open Studio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMode("landing")}
                className="hidden items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline-flex"
              >
                <Home className="h-3.5 w-3.5" />
                Product
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {NAV_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => enterStudio(t.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    mode === "studio" && activeTab === t.id
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content with Smooth Page Transitions */}
      <AnimatePresence mode="wait">
        {mode === "landing" ? (
          <motion.main
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <LandingPage onEnterStudio={enterStudio} />
          </motion.main>
        ) : (
          <motion.main
            key="studio"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8"
          >
            {error ? (
              <div className="surface-card flex flex-col items-center justify-center rounded-2xl p-12 text-center">
                <ShieldAlert className="h-8 w-8 text-[var(--danger)]" />
                <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  Unable to reach Caliber API
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadWorkspace()}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Connection
                </button>
              </div>
            ) : loading || !overview ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="surface-card h-28 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
                  ))}
                </div>
                <div className="surface-card h-80 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  {activeTab === "overview" && (
                    <OverviewTab
                      data={overview}
                      onNavigateTab={setActiveTab}
                      onSelectRunForDiff={(run) => {
                        setPreferredCandidateUid(run.run_uid);
                        setActiveTab("diff");
                      }}
                    />
                  )}
                  {activeTab === "diff" && <DiffTab runs={runs} preferredCandidateUid={preferredCandidateUid} />}
                  {activeTab === "runner" && (
                    <RunnerTab suites={overview.suites} models={models} onRunCreated={handleRunCreated} />
                  )}
                  {activeTab === "redteam" && <RedTeamTab suites={overview.suites} models={models} />}
                  {activeTab === "router" && <RouterTab />}
                </motion.div>
              </AnimatePresence>
            )}
          </motion.main>
        )}
      </AnimatePresence>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigateTab={(tab) => enterStudio(tab)}
        onGoLanding={() => setMode("landing")}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
