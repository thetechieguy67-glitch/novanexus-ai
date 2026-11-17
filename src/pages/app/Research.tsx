import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Clock, Globe, Search, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const DEPTHS = [
  { id: "quick", label: "Quick", hint: "2 queries · 3 sources" },
  { id: "standard", label: "Standard", hint: "4 queries · 5 sources" },
  { id: "deep", label: "Deep", hint: "6 queries · 8 sources" },
] as const;

export default function Research() {
  const runs = useQuery(api.library.listResearch);
  const runResearch = useAction(api.research.run);
  const removeRun = useMutation(api.library.deleteResearch);
  const [topic, setTopic] = useState("");
  const [depth, setDepth] = useState<(typeof DEPTHS)[number]["id"]>("standard");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<Id<"researchRuns"> | null>(null);

  const open = useQuery(
    api.library.getResearch,
    openId ? { id: openId } : "skip",
  );

  async function start() {
    const clean = topic.trim();
    if (!clean) {
      toast.error("Enter a research topic first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = await runResearch({ topic: clean, depth });
      setOpenId(id);
      toast.success("Research finished — report opened");
      setTopic("");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Research failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const sources = (() => {
    if (!open?.sources) return [] as { title: string; url: string }[];
    try {
      return JSON.parse(open.sources) as { title: string; url: string }[];
    } catch {
      return [];
    }
  })();

  return (
    <AppShell>
      <PageHeader
        eyebrow="Deep Research"
        title="Agentic research, cited"
        subtitle="A real planner splits your topic into sub-queries, searches Wikipedia, reads the pages, then writes a cited report. Every source link is live — nothing is invented."
        icon={Search}
        actions={<Badge tone="live">Free · no search key</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Panel title="New research run">
            <div className="space-y-3">
              <Field label="Topic" hint="be specific">
                <textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  rows={3}
                  placeholder="e.g. How do mixture-of-experts models reduce inference cost?"
                  className={inputClass}
                />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {DEPTHS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDepth(d.id)}
                    className={
                      "rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors " +
                      (depth === d.id
                        ? "border-indigo-400/60 bg-indigo-500/15 text-foreground"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span className="block font-medium">{d.label}</span>
                    <span className="block text-[10px] text-muted-foreground">{d.hint}</span>
                  </button>
                ))}
              </div>
              {error && <ErrorNote message={error} />}
              <NeonButton onClick={() => void start()} loading={busy} disabled={busy} className="w-full">
                <Sparkles className="size-4" /> {busy ? "Researching…" : "Run research"}
              </NeonButton>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Sources: Wikipedia search + summary APIs. Synthesis runs on your configured model
                (OpenRouter or NVIDIA NIM). Research needs an active model key; search itself is free.
              </p>
            </div>
          </Panel>

          <Panel title="History" hint={runs?.length ? `${runs.length} runs` : undefined}>
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {runs === undefined && <p className="text-xs text-muted-foreground">Loading…</p>}
              {runs?.length === 0 && (
                <p className="text-xs text-muted-foreground">No reports yet.</p>
              )}
              {runs?.map((r) => (
                <div
                  key={r._id}
                  className={
                    "group flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors " +
                    (openId === r._id
                      ? "border-indigo-400/50 bg-indigo-500/10"
                      : "border-white/5 bg-white/[0.02] hover:border-white/15")
                  }
                >
                  <button onClick={() => setOpenId(r._id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-xs font-medium">{r.topic}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                      {r.status === "running" && <Badge tone="warn">running</Badge>}
                      {r.status === "error" && <Badge tone="warn">error</Badge>}
                      {r.status === "done" && <Badge tone="live">done</Badge>}
                      <span>{r.depth}</span>
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void removeRun({ id: r._id });
                      if (openId === r._id) setOpenId(null);
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete report"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <AnimatePresence mode="wait">
            {!open && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Empty
                  icon={BookOpen}
                  title="No report selected"
                  body="Run a topic on the left, or pick a past run from history. Reports keep their sources so you can verify every claim."
                />
              </motion.div>
            )}
            {open && (
              <motion.div
                key={open._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <Panel
                  title={open.topic}
                  actions={
                    <>
                      <Badge tone={open.status === "done" ? "live" : open.status === "error" ? "warn" : "default"}>
                        {open.status}
                      </Badge>
                      <Badge tone="muted">{open.depth}</Badge>
                    </>
                  }
                >
                  <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" />
                      {new Date(open.createdAt).toLocaleString()}
                    </span>
                    {sources.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="size-3" />
                        {sources.length} live sources
                      </span>
                    )}
                  </div>

                  {open.status === "running" && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-indigo-200">
                        <span className="size-1.5 animate-pulse rounded-full bg-indigo-400" />
                        Planning queries and reading sources…
                      </div>
                      {open.queries && (
                        <div className="flex flex-wrap gap-1.5">
                          {(JSON.parse(open.queries) as string[]).map((q) => (
                            <span
                              key={q}
                              className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-muted-foreground"
                            >
                              {q}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {open.status === "error" && (
                    <ErrorNote message={open.error ?? "Research failed."} />
                  )}

                  {open.status === "done" && open.report && (
                    <div className="mt-2">
                      <Markdown content={open.report} />
                    </div>
                  )}
                </Panel>

                {sources.length > 0 && (
                  <Panel title="Sources" hint="fetched live during this run">
                    <ol className="space-y-1.5">
                      {sources.map((s, i) => (
                        <li key={s.url} className="flex gap-2 text-xs">
                          <span className="text-muted-foreground">[{i + 1}]</span>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate text-indigo-300 underline-offset-2 hover:underline"
                          >
                            {s.title}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </Panel>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AppShell>
  );
}
