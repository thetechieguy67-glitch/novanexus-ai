import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import { CalendarDays, Check, Circle, Plus, Sparkles, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const PRIORITIES = ["low", "normal", "high"] as const;
const DAY = 86_400_000;

function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function parseDateInput(value: string): number | undefined {
  if (!value) return undefined;
  const t = new Date(value + "T12:00:00").getTime();
  return Number.isNaN(t) ? undefined : t;
}

function labelDate(ts: number): string {
  const d = new Date(ts);
  const today = startOfDay(Date.now());
  const diff = Math.round((startOfDay(ts) - today) / DAY);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  if (diff <= 7) return `in ${diff}d`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Planner() {
  const tasks = useQuery(api.library.listTasks);
  const createTask = useMutation(api.library.createTask);
  const toggleTask = useMutation(api.library.toggleTask);
  const deleteTask = useMutation(api.library.deleteTask);
  const ask = useAction(api.assist.ask);

  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState<string>("normal");
  const [project, setProject] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState("");
  const [error, setError] = useState("");

  const open = tasks?.filter((t) => t.status === "open") ?? [];
  const today = startOfDay(Date.now());
  const overdue = open.filter((t) => t.due !== undefined && t.due < today);
  const upcoming = open.filter((t) => t.due !== undefined && t.due >= today && t.due < today + 7 * DAY);
  const someday = open.filter((t) => t.due === undefined || t.due >= today + 7 * DAY);
  const done = tasks?.filter((t) => t.status === "done") ?? [];

  // Month grid: real due-date counts, not decorative.
  const monthGrid = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const startWeekday = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const cells: { day: number; count: number; isToday: boolean }[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: 0, count: 0, isToday: false });
    for (let d = 1; d <= daysInMonth; d++) {
      const ts = new Date(now.getFullYear(), now.getMonth(), d, 12).getTime();
      const count = (tasks ?? []).filter((t) => t.due && startOfDay(t.due) === startOfDay(ts) && t.status === "open").length;
      cells.push({ day: d, count, isToday: d === now.getDate() });
    }
    return { cells, label: now.toLocaleDateString(undefined, { month: "long", year: "numeric" }) };
  }, [tasks]);

  async function addTask() {
    if (!title.trim()) {
      toast.error("Give the task a title.");
      return;
    }
    try {
      await createTask({
        title,
        due: parseDateInput(due),
        priority,
        project: project.trim() || undefined,
      });
      setTitle("");
      setDue("");
      setProject("");
      toast.success("Task added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add task");
    }
  }

  async function makePlan() {
    if (open.length === 0) {
      toast.error("Add some open tasks first.");
      return;
    }
    setBusy(true);
    setError("");
    setPlan("");
    try {
      const list = open
        .map(
          (t, i) =>
            `${i + 1}. ${t.title} — priority ${t.priority}` +
            (t.due ? `, due ${new Date(t.due).toLocaleDateString()}` : ", no date") +
            (t.project ? `, project ${t.project}` : "") +
            (t.notes ? `, notes: ${t.notes}` : ""),
        )
        .join("\n");
      const out = await ask({
        system:
          "You are a pragmatic day planner. Build a realistic plan for the user's open tasks: " +
          "order by urgency (overdue first) and impact, group into 'Morning', 'Afternoon', 'Evening', " +
          "estimate minutes for each, and name anything that should be dropped or delegated. " +
          "Max 8 scheduled items. Reply in Markdown with a short '### Focus' line first.",
        messages: [
          {
            role: "user",
            content: `Today is ${new Date().toLocaleString()}. Open tasks:\n${list}`,
          },
        ],
        maxTokens: 1200,
        temperature: 0.4,
      });
      setPlan(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Planning failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  function TaskRow({ task }: { task: NonNullable<typeof tasks>[number] }) {
    const overdueTask = task.status === "open" && task.due !== undefined && task.due < today;
    return (
      <div className="group flex items-start gap-2.5 rounded-xl border border-border/70 bg-secondary/30 px-2.5 py-2">
        <button
          onClick={() => void toggleTask({ id: task._id })}
          className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary"
          aria-label={task.status === "done" ? "Mark open" : "Mark done"}
        >
          {task.status === "done" ? (
            <span className="flex size-4 items-center justify-center rounded-full bg-primary/15">
              <Check className="size-3 text-primary" />
            </span>
          ) : (
            <Circle className="size-4" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p
            className={
              "text-[0.82rem] leading-snug " +
              (task.status === "done" ? "text-muted-foreground line-through" : "")
            }
          >
            {task.title}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
            {task.due !== undefined && (
              <span className={overdueTask ? "font-medium text-destructive" : ""}>
                {labelDate(task.due)}
              </span>
            )}
            {task.priority === "high" && <Badge tone="warn">high</Badge>}
            {task.project && <span className="truncate">#{task.project}</span>}
          </div>
          {task.notes && <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">{task.notes}</p>}
        </div>
        <button
          onClick={() => void deleteTask({ id: task._id })}
          className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
          aria-label="Delete task"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    );
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Productivity"
        title="Planner, tasks & timeline"
        subtitle="One task store powers the agenda, calendar, timeline and daily plan. Dates are real timestamps; reminders are computed from them. Browser push notifications are not implemented — nothing is scheduled while the tab is closed."
        icon={CalendarDays}
        actions={
          <Badge tone={overdue.length > 0 ? "warn" : "live"}>
            {open.length} open · {done.length} done
          </Badge>
        }
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Panel title="New task">
            <div className="space-y-2.5">
              <Field label="Title">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void addTask();
                  }}
                  placeholder="Draft the Q3 research brief"
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Due">
                  <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Priority">
                  <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Project" hint="optional">
                <input
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                  placeholder="launch"
                  className={inputClass}
                />
              </Field>
              <NeonButton onClick={() => void addTask()} className="w-full">
                <Plus className="size-3.5" /> Add task
              </NeonButton>
            </div>
          </Panel>

          <Panel title={monthGrid.label} hint="open tasks per day">
            <div className="grid grid-cols-7 gap-1 text-center">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <span key={i} className="pb-1 text-[9px] uppercase tracking-wide text-muted-foreground/70">
                  {d}
                </span>
              ))}
              {monthGrid.cells.map((c, i) =>
                c.day === 0 ? (
                  <span key={i} />
                ) : (
                  <span
                    key={i}
                    className={
                      "relative flex aspect-square items-center justify-center rounded-md border text-[10.5px] " +
                      (c.isToday
                        ? "border-primary/50 bg-primary/10 font-semibold text-foreground"
                        : c.count > 0
                          ? "border-border bg-card text-foreground"
                          : "border-transparent text-muted-foreground/70")
                    }
                  >
                    {c.day}
                    {c.count > 0 && (
                      <span className="absolute bottom-0.5 size-1 rounded-full bg-[var(--brand-violet)]" />
                    )}
                  </span>
                ),
              )}
            </div>
          </Panel>

          <Panel title="Reminders" hint="computed">
            {overdue.length + upcoming.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing due in the next 7 days.</p>
            ) : (
              <div className="space-y-1.5">
                {[...overdue, ...upcoming].slice(0, 6).map((t) => (
                  <div key={t._id} className="flex items-center gap-2 text-[11px]">
                    <span
                      className={
                        "size-1.5 rounded-full " +
                        ((t.due ?? 0) < today ? "bg-destructive" : "bg-[var(--brand-blue)]")
                      }
                    />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {t.due !== undefined ? labelDate(t.due) : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title="Daily plan"
            hint="AI-ordered from your real tasks"
            actions={
              <NeonButton variant="ghost" onClick={() => void makePlan()} loading={busy}>
                <Sparkles className="size-3.5" /> Plan my day
              </NeonButton>
            }
          >
            {error && <ErrorNote message={error} />}
            {!plan && !error && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Generates a time-boxed plan from your open tasks, sending only task titles, priorities and
                dates. Nothing is auto-completed or rescheduled — you keep control.
              </p>
            )}
            {plan && <Markdown content={plan} />}
          </Panel>

          <Panel title="Timeline" hint="created → due">
            {open.length === 0 ? (
              <p className="text-xs text-muted-foreground">No open tasks to plot.</p>
            ) : (
              <div className="space-y-2">
                {open
                  .filter((t) => t.due !== undefined)
                  .sort((a, b) => (a.due ?? 0) - (b.due ?? 0))
                  .slice(0, 10)
                  .map((t) => {
                    const start = startOfDay(t.createdAt);
                    const end = Math.max(startOfDay(t.due ?? Date.now()), start + DAY);
                    const horizonStart = Math.min(start, today - 3 * DAY);
                    const horizonEnd = Math.max(end, today + 10 * DAY);
                    const span = Math.max(1, horizonEnd - horizonStart);
                    const left = ((start - horizonStart) / span) * 100;
                    const width = Math.max(2, ((end - start) / span) * 100);
                    return (
                      <div key={t._id}>
                        <div className="mb-0.5 flex items-center justify-between text-[10px]">
                          <span className="min-w-0 truncate">{t.title}</span>
                          <span className="shrink-0 text-muted-foreground">
                            {t.due !== undefined ? new Date(t.due).toLocaleDateString() : ""}
                          </span>
                        </div>
                        <div className="relative h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div
                            className={
                              "absolute h-full rounded-full " +
                              (t.priority === "high"
                                ? "bg-gradient-to-r from-[var(--brand-violet)] to-[var(--brand-blue)]"
                                : "bg-primary/50")
                            }
                            style={{ left: `${left}%`, width: `${width}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </Panel>

          <Panel title="Agenda" hint={`${open.length} open`}>
            {tasks === undefined && <p className="text-xs text-muted-foreground">Loading…</p>}
            {tasks?.length === 0 && (
              <Empty
                icon={CalendarDays}
                title="No tasks yet"
                body="Add your first task on the left. It will appear in the agenda, calendar, timeline and the AI daily plan at once."
              />
            )}
            <div className="space-y-3">
              {[
                { label: "Overdue", rows: overdue },
                { label: "Next 7 days", rows: upcoming },
                { label: "Later & undated", rows: someday },
              ].map((section) =>
                section.rows.length === 0 ? null : (
                  <div key={section.label}>
                    <p className="mb-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                      {section.label}
                    </p>
                    <div className="space-y-1.5">
                      {section.rows.map((t) => (
                        <TaskRow key={t._id} task={t} />
                      ))}
                    </div>
                  </div>
                ),
              )}
              {done.length > 0 && (
                <div>
                  <p className="mb-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                    Completed
                  </p>
                  <div className="space-y-1.5">
                    {done.slice(0, 5).map((t) => (
                      <TaskRow key={t._id} task={t} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
