import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MODEL_CATALOG } from "@/lib/models";
import { useAction, useMutation, useQuery } from "convex/react";
import { Boxes, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const EMOJIS = ["🤖", "🧠", "✍️", "🧑‍💻", "📊", "🎓", "🎨", "⚡", "🔬", "💬"];

interface Draft {
  id?: Id<"assistants">;
  name: string;
  emoji: string;
  systemPrompt: string;
  modelSlug: string;
  temperature: number;
}

const EMPTY: Draft = {
  name: "",
  emoji: "🤖",
  systemPrompt: "",
  modelSlug: "deepseek/deepseek-v4.1-flash",
  temperature: 0.7,
};

export default function Assistants() {
  const assistants = useQuery(api.library.listAssistants);
  const save = useMutation(api.library.saveAssistant);
  const remove = useMutation(api.library.deleteAssistant);
  const ask = useAction(api.assist.ask);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [testing, setTesting] = useState<Id<"assistants"> | null>(null);
  const [testInput, setTestInput] = useState("");
  const [testReply, setTestReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const models = useMemo(() => {
    const featured = MODEL_CATALOG.filter((m) => m.featured);
    return (featured.length >= 4 ? featured : MODEL_CATALOG).slice(0, 30);
  }, []);

  async function commit() {
    if (!draft.name.trim()) {
      toast.error("Give the assistant a name.");
      return;
    }
    if (!draft.systemPrompt.trim()) {
      toast.error("Write the persona instructions.");
      return;
    }
    setBusy(true);
    try {
      await save(draft);
      toast.success(draft.id ? "Assistant updated" : "Assistant created");
      setDraft(EMPTY);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function test(a: NonNullable<typeof assistants>[number]) {
    const q = testInput.trim();
    if (!q) {
      toast.error("Type a test message.");
      return;
    }
    setBusy(true);
    setError("");
    setTestReply("");
    try {
      const out = await ask({
        system: a.systemPrompt,
        messages: [{ role: "user", content: q }],
        modelSlug: a.modelSlug,
        temperature: a.temperature,
        useMemory: true,
      });
      setTestReply(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Test failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Assistants"
        title="Custom AI personas"
        subtitle="Save a persona + model + temperature, then reuse it. Assistants are persisted in your account and every run is a real model call with your long-term memory attached."
        icon={Boxes}
        actions={<Badge tone="live">{assistants?.length ?? 0} saved</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[380px_1fr]">
        <Panel title={draft.id ? "Edit assistant" : "New assistant"}>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Field label="Emoji">
                <select
                  value={draft.emoji}
                  onChange={(e) => setDraft({ ...draft, emoji: e.target.value })}
                  className={inputClass + " w-20 text-center text-lg"}
                >
                  {EMOJIS.map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>
              </Field>
              <div className="flex-1">
                <Field label="Name">
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Thesis Editor"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
            <Field label="Persona / instructions" hint="applied to every message">
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                rows={6}
                placeholder="You are a ruthless academic editor. Cut filler, demand evidence, rewrite weak claims…"
                className={inputClass}
              />
            </Field>
            <Field label="Model">
              <select
                value={draft.modelSlug}
                onChange={(e) => setDraft({ ...draft, modelSlug: e.target.value })}
                className={inputClass}
              >
                {models.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name} — {m.vendor}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Temperature" hint={draft.temperature.toFixed(2)}>
              <input
                type="range"
                min={0}
                max={1.4}
                step={0.05}
                value={draft.temperature}
                onChange={(e) => setDraft({ ...draft, temperature: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </Field>
            <div className="flex gap-2">
              <NeonButton onClick={() => void commit()} loading={busy} className="flex-1">
                <Plus className="size-4" /> {draft.id ? "Update" : "Create"}
              </NeonButton>
              {draft.id && (
                <NeonButton variant="ghost" onClick={() => setDraft(EMPTY)}>
                  Cancel
                </NeonButton>
              )}
            </div>
          </div>
        </Panel>

        <div className="space-y-4">
          {assistants?.length === 0 && (
            <Empty
              icon={Boxes}
              title="No assistants yet"
              body="Create one: pick a model, write the persona, save. Then test it here — the reply is a real API call, not a canned response."
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {assistants?.map((a) => (
              <Panel key={a._id} className="flex flex-col">
                <div className="flex items-start gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-lg">
                    {a.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {a.modelSlug} · temp {a.temperature.toFixed(2)}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setDraft({
                        id: a._id,
                        name: a.name,
                        emoji: a.emoji,
                        systemPrompt: a.systemPrompt,
                        modelSlug: a.modelSlug,
                        temperature: a.temperature,
                      })
                    }
                    className="rounded p-1 text-muted-foreground hover:text-foreground"
                    aria-label="Edit"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    onClick={() => void remove({ id: a._id })}
                    className="rounded p-1 text-muted-foreground hover:text-rose-300"
                    aria-label="Delete"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">
                  {a.systemPrompt}
                </p>
                <NeonButton
                  variant="ghost"
                  className="mt-3 w-full"
                  onClick={() => {
                    setTesting(a._id);
                    setTestReply("");
                  }}
                >
                  Test this assistant
                </NeonButton>
              </Panel>
            ))}
          </div>

          {testing && (
            <Panel title="Test run" hint="real API call">
              <div className="space-y-2">
                <textarea
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  rows={2}
                  placeholder="Give it a message…"
                  className={inputClass}
                />
                {error && <ErrorNote message={error} />}
                <div className="flex gap-2">
                  <NeonButton
                    onClick={() => {
                      const a = assistants?.find((x) => x._id === testing);
                      if (a) void test(a);
                    }}
                    loading={busy}
                  >
                    <Send className="size-3.5" /> Run
                  </NeonButton>
                  <NeonButton
                    variant="ghost"
                    onClick={() => {
                      setTesting(null);
                      setTestReply("");
                      setTestInput("");
                    }}
                  >
                    Close
                  </NeonButton>
                </div>
                {testReply && (
                  <div className="rounded-xl border border-border bg-secondary/40 p-3">
                    <Markdown content={testReply} />
                  </div>
                )}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </AppShell>
  );
}
