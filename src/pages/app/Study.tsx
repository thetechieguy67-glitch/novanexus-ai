import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import { Check, GraduationCap, Layers, RotateCcw, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

interface QuizItem {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}
interface CardItem {
  front: string;
  back: string;
}

export default function Study() {
  const sets = useQuery(api.library.listQuizSets);
  const attempts = useQuery(api.library.listAttempts);
  const docs = useQuery(api.library.listDocuments);
  const ask = useAction(api.assist.ask);
  const saveSet = useMutation(api.library.saveQuizSet);
  const removeSet = useMutation(api.library.deleteQuizSet);
  const recordAttempt = useMutation(api.library.recordAttempt);

  const [kind, setKind] = useState<"quiz" | "flashcards">("quiz");
  const [source, setSource] = useState("");
  const [docId, setDocId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState<Id<"quizSets"> | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  const active = useQuery(api.library.getQuizSet, activeId ? { id: activeId } : "skip");

  const items = useMemo<QuizItem[] | CardItem[]>(() => {
    if (!active) return [];
    try {
      return JSON.parse(active.items) as QuizItem[] | CardItem[];
    } catch {
      return [];
    }
  }, [active]);

  const score = useMemo(() => {
    if (kind !== "quiz") return null;
    const quiz = items as QuizItem[];
    const graded = quiz.filter((q, i) => answers[i] === q.answer).length;
    return { graded, total: quiz.length };
  }, [answers, items, kind]);

  async function generate() {
    const material =
      (docId ? docs?.find((d) => d._id === docId)?.text ?? "" : "") + "\n" + source;
    const clean = material.trim();
    if (clean.length < 40) {
      toast.error("Paste notes, or pick a saved document, with at least a paragraph.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const schema =
        kind === "quiz"
          ? '{"items":[{"question":"...","options":["a","b","c","d"],"answer":0,"explanation":"..."}]}'
          : '{"items":[{"front":"...","back":"..."}]}';
      const out = await ask({
        system:
          "You are an exam author. Build study material strictly from the provided text. " +
          `Reply with ONLY JSON of shape ${schema}. ` +
          (kind === "quiz"
            ? "Give 8 questions, each with exactly 4 plausible options, one correct index, and a one-sentence explanation grounded in the text."
            : "Give 14 flashcards: a crisp prompt on the front and a complete, self-contained answer on the back."),
        messages: [{ role: "user", content: clean.slice(0, 24_000) }],
        maxTokens: 3200,
        temperature: 0.3,
      });
      const match = out.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("The model did not return valid JSON. Try again.");
      const parsed = JSON.parse(match[0]) as { items?: unknown[] };
      if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
        throw new Error("The model returned no study items.");
      }
      const title =
        (docId ? docs?.find((d) => d._id === docId)?.name : "") ||
        source.trim().slice(0, 60).replace(/\s+/g, " ") ||
        "Study set";
      const id = await saveSet({
        title,
        kind,
        source: clean.slice(0, 500),
        items: JSON.stringify(parsed.items),
      });
      setActiveId(id as Id<"quizSets">);
      setAnswers({});
      setSubmitted(false);
      setFlipped({});
      toast.success(`${parsed.items.length} items generated`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Generation failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!score || !activeId) return;
    setSubmitted(true);
    try {
      await recordAttempt({ setId: activeId, score: score.graded, total: score.total });
    } catch {
      /* progress is secondary to the quiz UI */
    }
  }

  const progress = (() => {
    if (!attempts || attempts.length === 0) return null;
    const pct = attempts.map((a) => (a.total > 0 ? (a.score / a.total) * 100 : 0));
    const avg = pct.reduce((x, y) => x + y, 0) / pct.length;
    return { count: attempts.length, avg, best: Math.max(...pct) };
  })();

  return (
    <AppShell>
      <PageHeader
        eyebrow="Study Universe"
        title="Tutor, quizzes & flashcards"
        subtitle="Generate study material from your own notes or a saved document, practise it, and track real scores. Every question is graded against an answer key the model had to produce up front."
        icon={GraduationCap}
        actions={progress ? <Badge tone="live">avg {progress.avg.toFixed(0)}%</Badge> : null}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[370px_1fr]">
        <div className="space-y-4">
          <Panel title="Generate">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {(["quiz", "flashcards"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setKind(k)}
                    className={
                      "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs capitalize transition-colors " +
                      (kind === k
                        ? "border-primary/50 bg-primary/10"
                        : "border-border bg-secondary/30 text-muted-foreground")
                    }
                  >
                    {k === "quiz" ? <GraduationCap className="size-3.5" /> : <Layers className="size-3.5" />}
                    {k}
                  </button>
                ))}
              </div>

              <Field label="From a saved document" hint="optional">
                <select value={docId} onChange={(e) => setDocId(e.target.value)} className={inputClass}>
                  <option value="">— paste notes instead —</option>
                  {docs?.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Notes / topic">
                <textarea
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  rows={6}
                  placeholder="Paste lecture notes, or describe the topic to be tested on…"
                  className={inputClass}
                />
              </Field>

              {error && <ErrorNote message={error} />}

              <NeonButton onClick={() => void generate()} loading={busy} className="w-full">
                Generate {kind}
              </NeonButton>
            </div>
          </Panel>

          <Panel title="Progress" hint={progress ? `${progress.count} attempts` : undefined}>
            {!progress ? (
              <p className="text-xs text-muted-foreground">Finish a quiz to start tracking scores.</p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-secondary/40 px-2.5 py-2">
                    <p className="text-[10px] text-muted-foreground">average</p>
                    <p className="font-mono text-sm">{progress.avg.toFixed(0)}%</p>
                  </div>
                  <div className="rounded-lg bg-secondary/40 px-2.5 py-2">
                    <p className="text-[10px] text-muted-foreground">best</p>
                    <p className="font-mono text-sm">{progress.best.toFixed(0)}%</p>
                  </div>
                </div>
                <div className="space-y-1">
                  {attempts?.slice(0, 6).map((a) => (
                    <div key={a._id} className="flex items-center gap-2 text-[11px]">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[var(--brand-blue)] to-[var(--brand-violet)]"
                          style={{ width: `${a.total ? (a.score / a.total) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right font-mono text-muted-foreground">
                        {a.score}/{a.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Sets" hint={sets?.length ? `${sets.length}` : undefined}>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {sets?.length === 0 && <p className="text-xs text-muted-foreground">Nothing generated yet.</p>}
              {sets?.map((s) => (
                <div
                  key={s._id}
                  className={
                    "group flex items-center gap-2 rounded-lg border px-2.5 py-2 " +
                    (activeId === s._id ? "border-primary/40 bg-primary/8" : "border-border/70 bg-secondary/30")
                  }
                >
                  <button
                    onClick={() => {
                      setActiveId(s._id);
                      setAnswers({});
                      setSubmitted(false);
                      setFlipped({});
                      setKind(s.kind as "quiz" | "flashcards");
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-xs font-medium">{s.title}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {s.kind} · {new Date(s.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void removeSet({ id: s._id });
                      if (activeId === s._id) setActiveId(null);
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                    aria-label="Delete set"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {!active && (
            <Empty
              icon={GraduationCap}
              title="Nothing loaded"
              body="Generate a quiz or a deck of flashcards from your notes. Sets are saved, so you can retake them any time and watch your scores move."
            />
          )}

          {active && kind === "quiz" && (
            <Panel
              title={active.title}
              hint={`${(items as QuizItem[]).length} questions`}
              actions={
                submitted ? (
                  <Badge tone={score && score.graded / Math.max(1, score.total) >= 0.6 ? "live" : "warn"}>
                    {score?.graded}/{score?.total}
                  </Badge>
                ) : null
              }
            >
              <div className="space-y-4">
                {(items as QuizItem[]).map((q, i) => {
                  const picked = answers[i];
                  return (
                    <div key={i} className="rounded-xl border border-border/70 bg-secondary/30 p-3">
                      <p className="mb-2 text-xs font-medium leading-relaxed">
                        {i + 1}. {q.question}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oi) => {
                          const isPicked = picked === oi;
                          const isRight = submitted && oi === q.answer;
                          const isWrong = submitted && isPicked && oi !== q.answer;
                          return (
                            <button
                              key={oi}
                              disabled={submitted}
                              onClick={() => setAnswers((prev) => ({ ...prev, [i]: oi }))}
                              className={
                                "flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors " +
                                (isRight
                                  ? "border-emerald-500/40 bg-emerald-500/10"
                                  : isWrong
                                    ? "border-rose-500/40 bg-rose-500/10"
                                    : isPicked
                                      ? "border-primary/50 bg-primary/8"
                                      : "border-border hover:border-primary/35")
                              }
                            >
                              {isRight ? (
                                <Check className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : isWrong ? (
                                <X className="size-3 shrink-0 text-rose-600 dark:text-rose-400" />
                              ) : (
                                <span className="size-3 shrink-0" />
                              )}
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                {!submitted ? (
                  <NeonButton
                    onClick={() => void submit()}
                    disabled={Object.keys(answers).length === 0}
                  >
                    Submit answers
                  </NeonButton>
                ) : (
                  <NeonButton
                    variant="ghost"
                    onClick={() => {
                      setAnswers({});
                      setSubmitted(false);
                    }}
                  >
                    <RotateCcw className="size-3.5" /> Retake
                  </NeonButton>
                )}
              </div>
            </Panel>
          )}

          {active && kind === "flashcards" && (
            <Panel title={active.title} hint={`${(items as CardItem[]).length} cards · tap to flip`}>
              <div className="grid gap-2 sm:grid-cols-2">
                {(items as CardItem[]).map((c, i) => (
                  <button
                    key={i}
                    onClick={() => setFlipped((p) => ({ ...p, [i]: !p[i] }))}
                    className={
                      "min-h-[110px] rounded-xl border p-3 text-left text-xs leading-relaxed transition-colors " +
                      (flipped[i]
                        ? "border-primary/40 bg-primary/8"
                        : "border-border bg-secondary/30 hover:border-border")
                    }
                  >
                    <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
                      {flipped[i] ? "answer" : "prompt"}
                    </span>
                    {flipped[i] ? c.back : c.front}
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </AppShell>
  );
}
