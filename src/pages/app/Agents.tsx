import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AGENTS, WORKFLOW_TEMPLATES, getAgent } from "@/lib/agents";
import { useAction, useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  CheckCircle2,
  CircleDashed,
  Play,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

interface PlanStep {
  agentId: string;
  title: string;
  instruction: string;
}
interface ExecutedStep extends PlanStep {
  agentName: string;
  emoji: string;
  output: string;
  status: "done" | "error";
}

function parseJson<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export default function Agents() {
  const runs = useQuery(api.library.listAgentRuns);
  const plan = useAction(api.agents.plan);
  const execute = useAction(api.agents.execute);
  const removeRun = useMutation(api.library.deleteAgentRun);

  const [goal, setGoal] = useState("");
  const [selected, setSelected] = useState<string[]>(["research", "project"]);
  const [runId, setRunId] = useState<Id<"agentRuns"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useQuery(api.library.getAgentRun, runId ? { id: runId } : "skip");
  const plannedSteps = parseJson<PlanStep[]>(run?.plan);
  const executedSteps = parseJson<ExecutedStep[]>(run?.steps);

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 6 ? prev : [...prev, id],
    );
  }

  async function makePlan() {
    if (!goal.trim()) {
      toast.error("Describe what the swarm should achieve.");
      return;
    }
    if (selected.length === 0) {
      toast.error("Pick at least one agent.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = await plan({ goal, agentIds: selected });
      setRunId(id);
      toast.success("Plan ready — review before running");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Planning failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function approveAndRun() {
    if (!runId) return;
    setBusy(true);
    setError("");
    try {
      await execute({ runId });
      toast.success("Swarm finished");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Execution failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Nexus Agent Swarm"
        title="Multi-agent collaboration"
        subtitle="A planner assigns your goal to specialist agents. You approve the plan before a single model call runs, then each agent works on the previous agent's output and a project manager merges the deliverable."
        icon={Users}
        actions={<Badge tone="live">Approval gated</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <Panel title="Goal">
            <div className="space-y-3">
              <Field label="What should the swarm build?">
                <textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  rows={5}
                  placeholder="Take my CLI tool from idea to launch: positioning, landing copy, pricing and a build plan."
                  className={inputClass}
                />
              </Field>

              <div>
                <p className="mb-1.5 text-xs font-medium">
                  Team <span className="text-muted-foreground">({selected.length}/6)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {AGENTS.map((a) => {
                    const on = selected.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        onClick={() => toggle(a.id)}
                        title={a.blurb}
                        className={
                          "flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] transition-colors " +
                          (on
                            ? "border-primary/50 bg-primary/10 text-foreground"
                            : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground")
                        }
                      >
                        <span>{a.emoji}</span>
                        {a.name.replace(" Agent", "")}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && <ErrorNote message={error} />}

              <NeonButton onClick={() => void makePlan()} loading={busy} className="w-full">
                <Bot className="size-4" /> Plan with swarm
              </NeonButton>
            </div>
          </Panel>

          <Panel title="Templates" hint="one click">
            <div className="space-y-1.5">
              {WORKFLOW_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setGoal(t.goal);
                    setSelected(t.agents);
                    setRunId(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg border border-border/70 bg-secondary/30 px-2.5 py-2 text-left transition-colors hover:border-primary/40"
                >
                  <span>{t.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{t.name}</span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {t.agents.length} agents
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Runs" hint={runs?.length ? `${runs.length}` : undefined}>
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {runs?.length === 0 && <p className="text-xs text-muted-foreground">No runs yet.</p>}
              {runs?.map((r) => (
                <div
                  key={r._id}
                  className={
                    "group flex items-center gap-2 rounded-lg border px-2.5 py-2 " +
                    (runId === r._id
                      ? "border-primary/40 bg-primary/8"
                      : "border-border/70 bg-secondary/30")
                  }
                >
                  <button onClick={() => setRunId(r._id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-xs">{r.goal}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {r.status.replace("_", " ")} · {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void removeRun({ id: r._id });
                      if (runId === r._id) setRunId(null);
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete run"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {!run && (
            <Empty
              icon={Users}
              title="No swarm selected"
              body="Write a goal, choose up to six specialists, and plan. You'll see every step before anything executes — and you can walk away, the plan is saved."
            />
          )}

          {run && (
            <>
              <Panel
                title={run.goal}
                actions={
                  <Badge
                    tone={
                      run.status === "done"
                        ? "live"
                        : run.status === "error"
                          ? "warn"
                          : run.status === "awaiting_approval"
                            ? "default"
                            : "muted"
                    }
                  >
                    {run.status.replace("_", " ")}
                  </Badge>
                }
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span>{(parseJson<string[]>(run.agentIds) ?? []).length} agents</span>
                  <span>·</span>
                  <span>{new Date(run.createdAt).toLocaleString()}</span>
                </div>
                {run.error && <div className="mt-2"><ErrorNote message={run.error} /></div>}

                {run.status === "awaiting_approval" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <NeonButton onClick={() => void approveAndRun()} loading={busy}>
                      <Play className="size-4" /> Approve & run
                    </NeonButton>
                    <NeonButton
                      variant="ghost"
                      onClick={() => {
                        setRunId(null);
                        setGoal(run.goal);
                      }}
                    >
                      Edit goal
                    </NeonButton>
                  </div>
                )}
                {run.status === "running" && (
                  <p className="mt-3 flex items-center gap-2 text-xs text-primary">
                    <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                    Agents are working sequentially — outputs stream in below.
                  </p>
                )}
              </Panel>

              {plannedSteps && (
                <Panel title="Plan" hint={`${plannedSteps.length} steps`}>
                  <ol className="space-y-2">
                    {plannedSteps.map((s, i) => {
                      const agent = getAgent(s.agentId);
                      const done = executedSteps?.[i];
                      return (
                        <li
                          key={i}
                          className="flex gap-2.5 rounded-xl border border-border/70 bg-secondary/30 p-2.5"
                        >
                          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/20 text-[10px] font-semibold">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                              <span>{agent?.emoji}</span>
                              {s.title}
                              <span className="text-[10px] font-normal text-muted-foreground">
                                {agent?.name ?? s.agentId}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                              {s.instruction}
                            </p>
                          </div>
                          {done ? (
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : run.status === "done" ? (
                            <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          ) : (
                            <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </Panel>
              )}

              <AnimatePresence>
                {executedSteps && executedSteps.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    {executedSteps.map((s, i) => (
                      <Panel key={i} title={`${s.emoji} ${s.agentName}`} hint={s.title}>
                        {s.status === "error" ? (
                          <ErrorNote message={s.output} />
                        ) : (
                          <div className="max-h-[340px] overflow-y-auto pr-1">
                            <Markdown content={s.output} />
                          </div>
                        )}
                      </Panel>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {run.summary && (
                <Panel title="Final deliverable" hint="merged by the Project Manager">
                  <Markdown content={run.summary} />
                </Panel>
              )}

              {run.status === "error" && (
                <Panel title="Run failed">
                  <div className="flex items-center gap-2 text-xs text-destructive">
                    <XCircle className="size-4" /> {run.error ?? "Unknown error"}
                  </div>
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
