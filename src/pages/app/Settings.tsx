import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MODEL_CATALOG, MODEL_COUNT } from "@/lib/models";
import { useNovaTheme } from "@/lib/theme";
import { useA11y } from "@/lib/a11y";
import { useAction, useConvex, useMutation, useQuery } from "convex/react";
import { Activity, Check, Download, Moon, Settings2, Sun, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const TONES = ["balanced", "concise", "detailed", "warm", "direct"] as const;
const LENGTHS = ["short", "medium", "long"] as const;

export default function Settings() {
  const settings = useQuery(api.library.getSettings);
  const saveSettings = useMutation(api.library.saveSettings);
  const prompts = useQuery(api.library.listPrompts);
  const savePrompt = useMutation(api.library.savePrompt);
  const removePrompt = useMutation(api.library.deletePrompt);
  const eraseAll = useMutation(api.library.eraseAllData);
  const convex = useConvex();
  const { theme, setTheme } = useNovaTheme();
  const { prefs, setA11y } = useA11y();

  const [instructions, setInstructions] = useState("");
  const [tone, setTone] = useState<string>("balanced");
  const [length, setLength] = useState<string>("medium");
  const [language, setLanguage] = useState("English");
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [modelSlug, setModelSlug] = useState("deepseek/deepseek-v4.1-flash");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const [promptTitle, setPromptTitle] = useState("");
  const [promptBody, setPromptBody] = useState("");
  const [promptCategory, setPromptCategory] = useState("general");

  const [confirmText, setConfirmText] = useState("");
  const [erasing, setErasing] = useState(false);

  const runHealthCheck = useAction(api.health.providers);
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<{
    checkedAt: number;
    results: {
      provider: string;
      configured: boolean;
      ok: boolean;
      status: number;
      detail: string;
      fingerprint: string;
    }[];
  } | null>(null);

  async function checkProviders() {
    setChecking(true);
    try {
      const result = await runHealthCheck({ model: modelSlug });
      setHealth(result);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Health check failed");
    } finally {
      setChecking(false);
    }
  }

  // Load once the query resolves (and after a save round-trip).
  useEffect(() => {
    if (!settings) return;
    setInstructions(settings.instructions);
    setTone(settings.tone);
    setLength(settings.length);
    setLanguage(settings.language);
    setMemoryEnabled(settings.memoryEnabled);
    setModelSlug(settings.defaultModelSlug);
  }, [settings?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  async function persist() {
    setSaving(true);
    setError("");
    try {
      await saveSettings({ instructions, tone, length, language, memoryEnabled, defaultModelSlug: modelSlug });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      toast.success("Preferences saved");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not save";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function exportAll() {
    try {
      const data = await convex.query(api.library.exportData, {});
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `novanexus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  async function addPrompt() {
    try {
      await savePrompt({ title: promptTitle, body: promptBody, category: promptCategory });
      setPromptTitle("");
      setPromptBody("");
      toast.success("Prompt saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save prompt");
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Nexus Command Center"
        title="Personal intelligence"
        subtitle="These preferences are injected into every AI call — chat, studio, research agents, study, documents and voice. Your instructions and response style travel with you across the whole OS."
        icon={Settings2}
        actions={saved ? <Badge tone="live">saved</Badge> : null}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Panel title="Custom instructions" hint="always applied">
            <Field
              label="How should NovaNexus work with you?"
              hint="max 4,000 characters"
            >
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={6}
                maxLength={4000}
                placeholder="I'm a final-year CS student. Explain with worked examples, prefer TypeScript, and never pad answers. Call me Sam."
                className={inputClass}
              />
            </Field>
          </Panel>

          <Panel title="Response style">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tone">
                <div className="flex flex-wrap gap-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t}
                      onClick={() => setTone(t)}
                      className={
                        "rounded-full border px-2.5 py-1 text-[11px] capitalize transition-colors " +
                        (tone === t
                          ? "border-primary/50 bg-primary/10 text-foreground"
                          : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground")
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Length">
                <div className="flex flex-wrap gap-1.5">
                  {LENGTHS.map((l) => (
                    <button
                      key={l}
                      onClick={() => setLength(l)}
                      className={
                        "rounded-full border px-2.5 py-1 text-[11px] capitalize transition-colors " +
                        (length === l
                          ? "border-primary/50 bg-primary/10 text-foreground"
                          : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground")
                      }
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Language">
                <input
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={inputClass}
                  placeholder="English"
                />
              </Field>
              <Field label="Default model" hint={`${MODEL_COUNT} available`}>
                <select
                  value={modelSlug}
                  onChange={(e) => setModelSlug(e.target.value)}
                  className={inputClass}
                >
                  {MODEL_CATALOG.map((m) => (
                    <option key={m.slug} value={m.slug}>
                      {m.name} · {m.vendor}
                      {m.free ? " · free" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/30 p-3">
              <input
                type="checkbox"
                checked={memoryEnabled}
                onChange={(e) => setMemoryEnabled(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--brand-violet)]"
              />
              <span>
                <span className="block text-[0.82rem] font-medium">Use long-term memory</span>
                <span className="block text-[11px] leading-relaxed text-muted-foreground">
                  When off, saved memories are excluded from every AI request. Nothing is deleted — your
                  Memory module keeps its entries.
                </span>
              </span>
            </label>

            {error && <div className="mt-3"><ErrorNote message={error} /></div>}

            <div className="mt-4 flex items-center gap-2">
              <NeonButton onClick={() => void persist()} loading={saving}>
                {saved ? <Check className="size-3.5" /> : null} Save preferences
              </NeonButton>
              {settings?.updatedAt && (
                <span className="text-[11px] text-muted-foreground">
                  last saved {new Date(settings.updatedAt).toLocaleString()}
                </span>
              )}
            </div>
          </Panel>

          <Panel title="Prompt library" hint={prompts?.length ? `${prompts.length} saved` : "empty"}>
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <input
                  value={promptTitle}
                  onChange={(e) => setPromptTitle(e.target.value)}
                  placeholder="Title — e.g. Code review checklist"
                  className={inputClass}
                />
                <select
                  value={promptCategory}
                  onChange={(e) => setPromptCategory(e.target.value)}
                  className={inputClass}
                >
                  {["general", "writing", "coding", "study", "business", "design", "research"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                value={promptBody}
                onChange={(e) => setPromptBody(e.target.value)}
                rows={3}
                placeholder="The prompt text you want to reuse in chat…"
                className={inputClass}
              />
              <NeonButton
                variant="ghost"
                onClick={() => void addPrompt()}
                disabled={!promptBody.trim()}
              >
                <Wand2 className="size-3.5" /> Save prompt
              </NeonButton>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Saved prompts appear in the chat composer. Type <kbd className="rounded border border-border bg-secondary px-1 font-mono text-[10px]">/</kbd> in an empty
                message to pull one up.
              </p>

              <div className="mt-3 space-y-1.5">
                {prompts?.map((p) => (
                  <div
                    key={p._id}
                    className="group flex items-start gap-2 rounded-xl border border-border/70 bg-secondary/30 px-2.5 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium">{p.title}</span>
                        <Badge tone="muted">{p.category}</Badge>
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {p.body}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground/70">{p.uses} uses</span>
                    <button
                      onClick={() =>
                        void removePrompt({ id: p._id as Id<"prompts"> }).catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : "Delete failed"),
                        )
                      }
                      className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                      aria-label="Delete prompt"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
                {prompts?.length === 0 && (
                  <p className="text-xs text-muted-foreground">No prompts saved yet.</p>
                )}
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Provider health" hint="real requests">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Calls the providers from the server with the keys this deployment holds, then sends one
              tiny completion to your default model. If chat says “User not found”, this tells you
              whether the key or the app is at fault.
            </p>
            <NeonButton
              variant="ghost"
              className="mt-2 w-full"
              loading={checking}
              onClick={() => void checkProviders()}
            >
              <Activity className="size-3.5" /> Test providers
            </NeonButton>
            {health && (
              <div className="mt-2 space-y-1.5">
                {health.results.map((r) => (
                  <div key={r.provider} className="rounded-lg border border-border/70 bg-secondary/30 px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={"size-1.5 shrink-0 rounded-full " + (r.ok ? "bg-emerald-500" : "bg-rose-500")}
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium">{r.provider}</span>
                      <span className="shrink-0 font-mono text-[9px] text-muted-foreground">
                        {r.status || "—"}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[10px] leading-relaxed text-muted-foreground">
                      {r.detail}
                    </p>
                    <p className="font-mono text-[9px] text-muted-foreground/70">{r.fingerprint}</p>
                  </div>
                ))}
                <p className="text-[9.5px] text-muted-foreground/70">
                  Checked {new Date(health.checkedAt).toLocaleTimeString()} · keys are never shown in full
                </p>
              </div>
            )}
          </Panel>

          <Panel title="Appearance">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTheme("light")}
                className={
                  "rounded-xl border p-2 text-left transition-colors " +
                  (theme === "light" ? "border-primary/50 bg-primary/8" : "border-border bg-secondary/30")
                }
              >
                <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium">
                  <Sun className="size-3.5" /> Ivory
                </span>
                <span className="block h-12 rounded-lg border border-[#e6e0d4] bg-[#fbf9f4]" />
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={
                  "rounded-xl border p-2 text-left transition-colors " +
                  (theme === "dark" ? "border-primary/50 bg-primary/8" : "border-border bg-secondary/30")
                }
              >
                <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium">
                  <Moon className="size-3.5" /> Charcoal
                </span>
                <span className="block h-12 rounded-lg border border-[#33313a] bg-[#1b1a20]" />
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              The theme is remembered on this device and applies to every workspace.
            </p>
          </Panel>

          <Panel title="Accessibility">
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium">Text size</span>
                  <span className="font-mono text-muted-foreground">{Math.round(prefs.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={90}
                  max={130}
                  step={5}
                  value={Math.round(prefs.scale * 100)}
                  onChange={(e) => setA11y({ scale: Number(e.target.value) / 100 })}
                  className="w-full accent-[var(--brand-violet)]"
                />
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                  Scales the entire interface, not just chat text.
                </p>
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={prefs.reduceMotion}
                  onChange={(e) => setA11y({ reduceMotion: e.target.checked })}
                  className="mt-0.5 size-3.5 accent-[var(--brand-violet)]"
                />
                <span>
                  <span className="block font-medium">Reduce motion</span>
                  <span className="block text-[10.5px] text-muted-foreground">
                    Disables page and message animations.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={prefs.underlineLinks}
                  onChange={(e) => setA11y({ underlineLinks: e.target.checked })}
                  className="mt-0.5 size-3.5 accent-[var(--brand-violet)]"
                />
                <span>
                  <span className="block font-medium">Always underline links</span>
                  <span className="block text-[10.5px] text-muted-foreground">
                    Helps distinguish links without relying on colour.
                  </span>
                </span>
              </label>
              <p className="text-[10.5px] leading-relaxed text-muted-foreground/80">
                Stored on this device only, so it never changes what other devices see.
              </p>
            </div>
          </Panel>

          <Panel title="Data & backup">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Download every conversation, file, report, project and memory as one JSON file. This is a
              real export of your rows — not a summary.
            </p>
            <NeonButton variant="ghost" className="mt-2 w-full" onClick={() => void exportAll()}>
              <Download className="size-3.5" /> Export my data
            </NeonButton>
          </Panel>

          <Panel title="Danger zone">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Permanently deletes all NovaNexus content in this account: chats, files, research, studio
              items, documents, agent runs, study sets, dev projects, prompts, memories and settings. Your
              sign-in account stays. This cannot be undone — export first.
            </p>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type ERASE to confirm"
              className={inputClass + " mt-2"}
            />
            <NeonButton
              variant="ghost"
              className="mt-2 w-full text-destructive"
              loading={erasing}
              disabled={confirmText.trim().toUpperCase() !== "ERASE"}
              onClick={async () => {
                setErasing(true);
                try {
                  const count = await eraseAll({ confirmation: confirmText });
                  setConfirmText("");
                  toast.success(`Deleted ${count} records`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Could not erase data");
                } finally {
                  setErasing(false);
                }
              }}
            >
              <Trash2 className="size-3.5" /> Erase all my data
            </NeonButton>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
