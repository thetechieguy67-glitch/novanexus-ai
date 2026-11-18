import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import { MODEL_CATALOG, getModelBySlug, type NovaModel } from "@/lib/models";
import { useAction } from "convex/react";
import { Columns3, Gauge, Play, Sparkles, Timer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

/**
 * Deterministic model router. Rules first, model catalog second — the choice is
 * explainable, and the same prompt always routes to the same model.
 */
function route(prompt: string): { slug: string; reason: string } {
  const p = prompt.toLowerCase();
  const pick = (slug: string, reason: string) => ({ slug, reason });
  if (/\b(code|bug|react|typescript|python|sql|api|function|refactor)\b/.test(p)) {
    return pick("deepseek/deepseek-v4.1-flash", "coding keywords detected");
  }
  if (/\b(proof|derive|reason|step by step|logic|math|algorithm)\b/.test(p)) {
    return pick("deepseek/deepseek-v4.1-flash", "reasoning keywords detected");
  }
  if (/\b(image|photo|picture|diagram|what is in this)\b/.test(p)) {
    const vision = MODEL_CATALOG.find((m) => m.capabilities.includes("vision") && m.free);
    if (vision) return pick(vision.slug, "vision capability required");
  }
  if (/\b(summar|rewrite|email|draft|blog|copy|tone)\b/.test(p)) {
    const writer = MODEL_CATALOG.find((m) => m.free && m.capabilities.includes("text"));
    if (writer) return pick(writer.slug, "writing task, free text model");
  }
  if (/\b(search|source|cite|latest|research)\b/.test(p)) {
    return pick("deepseek/deepseek-v4.1-flash", "research-oriented phrasing");
  }
  return pick("deepseek/deepseek-v4.1-flash", "general-purpose default");
}

interface Run {
  slug: string;
  ok: boolean;
  text: string;
  ms: number;
}

export default function Compare() {
  const ask = useAction(api.assist.ask);
  const textModels = MODEL_CATALOG.filter((m: NovaModel) => m.capabilities.includes("text"));

  const [prompt, setPrompt] = useState("");
  const [a, setA] = useState("deepseek/deepseek-v4.1-flash");
  const [b, setB] = useState(textModels.find((m) => m.free)?.slug ?? a);
  const [c, setC] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const suggested = prompt.trim() ? route(prompt) : null;

  async function runAll() {
    const text = prompt.trim();
    if (!text) {
      toast.error("Enter a prompt to compare.");
      return;
    }
    const slugs = [...new Set([a, b, c].filter(Boolean))];
    if (slugs.length < 2) {
      toast.error("Pick at least two different models.");
      return;
    }
    setBusy(true);
    setError("");
    setRuns([]);
    try {
      const results = await Promise.all(
        slugs.map(async (slug): Promise<Run> => {
          const started = performance.now();
          try {
            const out = await ask({
              system:
                "You are one of several models answering the same prompt for comparison. " +
                "Answer directly and completely; do not mention that you are being compared.",
              messages: [{ role: "user", content: text }],
              modelSlug: slug,
              maxTokens: 900,
              temperature: 0.5,
            });
            return { slug, ok: true, text: out, ms: Math.round(performance.now() - started) };
          } catch (e) {
            return {
              slug,
              ok: false,
              text: e instanceof Error ? e.message : "Request failed",
              ms: Math.round(performance.now() - started),
            };
          }
        }),
      );
      setRuns(results);
      if (results.every((r) => !r.ok)) setError("Every model failed. Check provider keys and quotas.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Nexus Intelligence Core"
        title="Multi-model comparison"
        subtitle="Send the same prompt to two or three models in parallel and read the answers side by side, with real wall-clock latency. The router suggestion is a deterministic rule set, not a model."
        icon={Columns3}
        actions={<Badge tone="live">{MODEL_CATALOG.length} models</Badge>}
      />

      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-8">
        <Panel title="Prompt">
          <div className="space-y-3">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Compare how different models explain database indexing to a junior developer."
              className={inputClass}
            />
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                { label: "Model A", value: a, set: setA },
                { label: "Model B", value: b, set: setB },
                { label: "Model C (optional)", value: c, set: setC },
              ].map((field) => (
                <Field key={field.label} label={field.label}>
                  <select
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    className={inputClass}
                  >
                    {field.label.includes("optional") && <option value="">— none —</option>}
                    {textModels.map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.name}
                        {m.free ? " · free" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>

            {suggested && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-secondary/30 px-3 py-2 text-[11px]">
                <Gauge className="size-3.5 text-primary" />
                <span className="font-medium">Router suggests</span>
                <span className="text-muted-foreground">
                  {getModelBySlug(suggested.slug)?.name ?? suggested.slug} — {suggested.reason}
                </span>
                <button
                  onClick={() => setA(suggested.slug)}
                  className="ml-auto rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                >
                  use as A
                </button>
              </div>
            )}

            {error && <ErrorNote message={error} />}
            <NeonButton onClick={() => void runAll()} loading={busy}>
              <Play className="size-3.5" /> Compare models
            </NeonButton>
          </div>
        </Panel>

        {runs.length === 0 && !busy && (
          <Empty
            icon={Columns3}
            title="No comparison yet"
            body="Pick two models, enter a prompt and run. Each answer is a real completion with its own latency, so you can judge quality and speed together."
          />
        )}

        {runs.length > 0 && (
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {runs.map((run) => {
              const meta = getModelBySlug(run.slug);
              return (
                <Panel
                  key={run.slug}
                  title={meta?.name ?? run.slug}
                  hint={meta?.vendor}
                  className="min-w-0"
                  actions={
                    <span className="flex items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-[9.5px] text-muted-foreground">
                      <Timer className="size-2.5" /> {(run.ms / 1000).toFixed(1)}s
                    </span>
                  }
                >
                  {!run.ok ? (
                    <ErrorNote message={run.text} />
                  ) : (
                    <div className="max-h-[420px] overflow-y-auto pr-1">
                      <Markdown content={run.text} />
                    </div>
                  )}
                </Panel>
              );
            })}
          </div>
        )}

        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
          <Sparkles className="mt-0.5 size-3 shrink-0" />
          Latency covers the full round trip to the provider from this browser and varies with model load.
          Comparisons are not stored — copy anything you want to keep.
        </p>
      </div>
    </AppShell>
  );
}
