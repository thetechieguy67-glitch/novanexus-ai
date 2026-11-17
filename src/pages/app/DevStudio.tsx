import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  Bug,
  Code2,
  Download,
  Eye,
  FileCode2,
  Play,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const STARTER = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>NovaNexus app</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      font-family: ui-sans-serif, system-ui, sans-serif; color: #e8e9f3;
      background: radial-gradient(60vw 60vw at 20% 0%, #1b1b3a, #07070c 70%);
    }
    .card {
      padding: 2.5rem; border-radius: 18px; border: 1px solid rgba(255,255,255,.12);
      background: rgba(255,255,255,.04); backdrop-filter: blur(12px); text-align: center;
    }
    h1 { margin: 0 0 .5rem; font-size: 1.6rem; }
    p { margin: 0 0 1.25rem; color: #9aa0b5; }
    button {
      padding: .65rem 1.2rem; border-radius: 10px; border: 0; cursor: pointer;
      color: #fff; background: linear-gradient(90deg,#38bdf8,#818cf8,#e879f9);
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello, NovaNexus</h1>
    <p>Edit the code, the preview updates as you type.</p>
    <button onclick="document.querySelector('h1').textContent='It works'">Try it</button>
  </div>
</body>
</html>`;

export default function DevStudio() {
  const projects = useQuery(api.library.listDevProjects);
  const saveProject = useMutation(api.library.saveDevProject);
  const deleteProject = useMutation(api.library.deleteDevProject);
  const ask = useAction(api.assist.ask);

  const [name, setName] = useState("untitled-app");
  const [code, setCode] = useState(STARTER);
  const [projectId, setProjectId] = useState<Id<"devProjects"> | null>(null);
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState(STARTER);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPreview(code), 450);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [code]);

  const size = useMemo(() => `${code.length.toLocaleString()} chars`, [code]);

  async function persist() {
    try {
      const id = await saveProject({ id: projectId ?? undefined, name, language: "html", code });
      setProjectId(id as Id<"devProjects">);
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  }

  async function ai(task: "build" | "fix" | "explain" | "review") {
    const prompt = brief.trim();
    if (task === "build" && !prompt) {
      toast.error("Describe what to build first.");
      return;
    }
    setBusy(task);
    setError("");
    setNotes("");
    try {
      if (task === "build") {
        const out = await ask({
          system:
            "You are a front-end engineer. Reply with ONLY a complete self-contained HTML document (inline CSS/JS, no build step, no fences, no commentary). " +
            "It must run by opening the file: responsive, accessible, keyboard friendly, dark modern design.",
          messages: [{ role: "user", content: prompt }],
          maxTokens: 6000,
          temperature: 0.6,
        });
        const doc = extractHtml(out);
        if (!doc) throw new Error("The model returned no HTML.");
        setCode(doc);
        setNotes("Generated from your brief.");
        toast.success("App generated");
      } else if (task === "fix") {
        const out = await ask({
          system:
            "You are a debugging engineer. You receive a full HTML document. Find real bugs (JS errors, broken handlers, invalid markup, overflow) and " +
            "reply with ONLY the corrected complete document, no fences, no commentary.",
          messages: [{ role: "user", content: code.slice(0, 40_000) }],
          maxTokens: 6000,
          temperature: 0.2,
        });
        const doc = extractHtml(out);
        if (!doc) throw new Error("The model returned no HTML.");
        setCode(doc);
        setNotes("Applied a full-document fix pass. Review the diff in your editor before shipping.");
        toast.success("Fix applied to the editor");
      } else if (task === "explain") {
        const out = await ask({
          system:
            "Explain this code to its author in Markdown: what it does, how the pieces connect, the tricky parts, and what to improve. Be concrete and brief.",
          messages: [{ role: "user", content: code.slice(0, 30_000) }],
          maxTokens: 1600,
          temperature: 0.3,
        });
        setNotes(out);
      } else {
        const out = await ask({
          system:
            "Review this HTML app as a senior engineer. List only real, specific issues under: Accessibility, Performance, Security, Correctness. " +
            "Then give 3 prioritised fixes with code snippets. No generic advice.",
          messages: [{ role: "user", content: code.slice(0, 30_000) }],
          maxTokens: 2000,
          temperature: 0.3,
        });
        setNotes(out);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "AI request failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Nexus Developer Studio"
        title="Editor, live preview, AI engineer"
        subtitle="A real editor with a sandboxed preview that updates as you type. Generate an app, run a fix pass, explain or review code — every action is a live model call on the document you see."
        icon={Code2}
        actions={<Badge tone="live">{size}</Badge>}
      />

      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass + " max-w-xs"}
            placeholder="project name"
          />
          <NeonButton variant="ghost" onClick={() => void persist()}>
            <Save className="size-3.5" /> Save
          </NeonButton>
          <NeonButton
            variant="ghost"
            onClick={() => {
              const blob = new Blob([code], { type: "text/html" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${name || "app"}.html`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download className="size-3.5" /> Download
          </NeonButton>
          <NeonButton
            variant="ghost"
            onClick={() => {
              setProjectId(null);
              setName("untitled-app");
              setCode(STARTER);
              setNotes("");
            }}
          >
            <FileCode2 className="size-3.5" /> New
          </NeonButton>
          {projectId && (
            <Badge tone="muted">saved project</Badge>
          )}
        </div>

        <Panel title="AI engineer">
          <div className="space-y-2">
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              rows={2}
              placeholder="Describe an app to build — e.g. a kanban board with drag and drop and localStorage."
              className={inputClass}
            />
            <div className="flex flex-wrap gap-2">
              <NeonButton onClick={() => void ai("build")} loading={busy === "build"}>
                <Sparkles className="size-3.5" /> Build
              </NeonButton>
              <NeonButton variant="ghost" onClick={() => void ai("fix")} loading={busy === "fix"}>
                <Bug className="size-3.5" /> Fix bugs
              </NeonButton>
              <NeonButton variant="ghost" onClick={() => void ai("explain")} loading={busy === "explain"}>
                Explain
              </NeonButton>
              <NeonButton variant="ghost" onClick={() => void ai("review")} loading={busy === "review"}>
                Review
              </NeonButton>
            </div>
            {error && <ErrorNote message={error} />}
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              “Build” replaces the editor with a generated app. “Fix bugs” returns a corrected full document — you can always undo by
              switching back to a saved project.
            </p>
          </div>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Editor" hint="HTML / CSS / JS">
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="h-[520px] w-full resize-none rounded-xl border border-white/10 bg-black/60 p-3 font-mono text-[11px] leading-relaxed text-emerald-100/90 outline-none focus:border-indigo-400/50"
            />
          </Panel>

          <Panel title="Live preview" hint="sandboxed iframe" actions={<Eye className="size-3.5 text-muted-foreground" />}>
            <div className="overflow-hidden rounded-xl border border-white/10 bg-white">
              <iframe
                title="Live preview"
                srcDoc={preview}
                sandbox="allow-scripts allow-modals"
                className="h-[520px] w-full"
              />
            </div>
          </Panel>
        </div>

        {notes && (
          <Panel title="AI notes">
            <div className="max-h-[400px] overflow-y-auto pr-1">
              <Markdown content={notes} />
            </div>
          </Panel>
        )}

        <Panel title="Projects" hint={projects?.length ? `${projects.length} saved` : undefined}>
          {projects?.length === 0 ? (
            <Empty
              icon={FileCode2}
              title="No saved projects"
              body="Save the current document to keep it in your account. Projects load back into the editor and preview instantly."
            />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {projects?.map((p) => (
                <div
                  key={p._id}
                  className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
                >
                  <Play className="size-3.5 text-indigo-300" />
                  <button
                    onClick={() => {
                      setProjectId(p._id);
                      setName(p.name);
                      setCode(p.code);
                      setNotes("");
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-xs font-medium">{p.name}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(p.updatedAt).toLocaleString()}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void deleteProject({ id: p._id });
                      if (projectId === p._id) setProjectId(null);
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete project"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}

function extractHtml(raw: string): string {
  const fence = raw.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : raw;
  const lower = body.toLowerCase();
  const start = lower.indexOf("<!doctype");
  const alt = lower.indexOf("<html");
  const from = start >= 0 ? start : alt;
  return (from >= 0 ? body.slice(from) : body).trim();
}
