import { api } from "@/convex/_generated/api";
import { MODEL_CATALOG } from "@/lib/models";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  Code2,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Presentation,
  Save,
  Trash2,
  Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

type Kind = "image" | "design" | "deck" | "site";

const KINDS: { id: Kind; label: string; icon: typeof Wand2; hint: string }[] = [
  { id: "image", label: "Image", icon: ImageIcon, hint: "Free FLUX generation" },
  { id: "design", label: "Design", icon: Palette, hint: "Poster / social / UI" },
  { id: "deck", label: "Deck", icon: Presentation, hint: "Slides in HTML" },
  { id: "site", label: "Website", icon: Code2, hint: "Complete HTML page" },
];

const SYSTEMS: Record<Exclude<Kind, "image">, string> = {
  design:
    "You are a senior visual designer. Reply with ONLY a complete self-contained HTML document (inline CSS, inline SVG allowed, Google Fonts allowed) that renders a beautiful, modern design for the brief. " +
    "Use a dark futuristic palette with blue/violet gradients unless the brief says otherwise. No markdown fences, no commentary.",
  deck:
    "You are a presentation designer. Reply with ONLY a complete self-contained HTML document that renders a slide deck: one <section> per slide, each exactly 100vw x 100vh, " +
    "arrow-key and click navigation with small inline JS, large readable type, consistent dark neon theme. No markdown fences, no commentary.",
  site:
    "You are a senior front-end engineer. Reply with ONLY a complete self-contained HTML document (inline CSS/JS, no build step) implementing the requested website: hero, features, " +
    "proof, pricing and footer as appropriate, responsive, accessible, dark futuristic theme with neon blue-violet accents. No markdown fences, no commentary.",
};

function extractHtml(raw: string): string {
  const fence = raw.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : raw;
  const start = body.toLowerCase().indexOf("<!doctype");
  const startHtml = body.toLowerCase().indexOf("<html");
  const from = start >= 0 ? start : startHtml;
  return (from >= 0 ? body.slice(from) : body).trim();
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Studio() {
  const [kind, setKind] = useState<Kind>("image");
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("deepseek/deepseek-v4.1-flash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<{ url: string; via: string; model: string }[]>([]);
  const [html, setHtml] = useState("");
  const [note, setNote] = useState("");

  const generateImage = useAction(api.media.generateImageDirect);
  const ask = useAction(api.assist.ask);
  const saveItem = useMutation(api.library.saveStudioItem);
  const items = useQuery(api.library.listStudio);
  const removeItem = useMutation(api.library.deleteStudioItem);

  const models = useMemo(() => {
    const featured = MODEL_CATALOG.filter((m) => m.featured);
    const pool = featured.length >= 4 ? featured : MODEL_CATALOG;
    return pool.slice(0, 24);
  }, []);

  async function run() {
    const clean = prompt.trim();
    if (!clean) {
      toast.error("Describe what to create first.");
      return;
    }
    setBusy(true);
    setError("");
    setHtml("");
    setImages([]);
    setNote("");
    try {
      if (kind === "image") {
        const res = await generateImage({ prompt: clean });
        setImages(res.images);
        setNote(res.note ?? "");
        if (res.images.length === 0) setError("No provider returned an image. Try again.");
        else toast.success(`Image ready via ${res.images[0].via}`);
      } else {
        const out = await ask({
          system: SYSTEMS[kind],
          messages: [{ role: "user", content: clean }],
          modelSlug: model,
          maxTokens: 6000,
          temperature: 0.7,
        });
        const doc = extractHtml(out);
        if (!doc) throw new Error("The model returned no HTML.");
        setHtml(doc);
        toast.success("Generated");
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Generation failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const title = prompt.trim().slice(0, 80) || "Untitled";
    try {
      if (kind === "image" && images[0]) {
        await saveItem({ kind, title, prompt, content: images[0].url });
        toast.success("Saved to Studio library");
      } else if (html) {
        await saveItem({ kind, title, prompt, content: html });
        toast.success("Saved to Studio library");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Studio"
        title="Images, designs, decks, sites"
        subtitle="Images render through the free FLUX chain (Pollinations → NVIDIA NIM). Designs, decks and sites are generated as complete HTML you own — preview, download, done."
        icon={Wand2}
        actions={<Badge tone="live">Real output</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Panel title="Create">
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    onClick={() => setKind(k.id)}
                    className={
                      "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] transition-colors " +
                      (kind === k.id
                        ? "border-indigo-400/60 bg-indigo-500/15 text-foreground"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground")
                    }
                  >
                    <k.icon className="size-4" />
                    {k.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {KINDS.find((k) => k.id === kind)?.hint}
              </p>

              <Field label="Brief">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  placeholder={
                    kind === "image"
                      ? "a neon cyberpunk fox in the rain, cinematic, 35mm"
                      : kind === "deck"
                        ? "6-slide pitch deck for a solar micro-grid startup"
                        : kind === "site"
                          ? "landing page for an AI note-taking app"
                          : "poster for a synthwave concert, bold type"
                  }
                  className={inputClass}
                />
              </Field>

              {kind !== "image" && (
                <Field label="Model">
                  <select value={model} onChange={(e) => setModel(e.target.value)} className={inputClass}>
                    {models.map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.name} — {m.vendor}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {error && <ErrorNote message={error} />}

              <NeonButton onClick={() => void run()} loading={busy} className="w-full">
                {busy ? "Working…" : kind === "image" ? "Generate image" : "Generate"}
              </NeonButton>

              {(html || images.length > 0) && (
                <div className="flex gap-2">
                  <NeonButton variant="ghost" onClick={() => void save()} className="flex-1">
                    <Save className="size-3.5" /> Save
                  </NeonButton>
                  <NeonButton
                    variant="ghost"
                    className="flex-1"
                    onClick={() => {
                      if (kind === "image" && images[0]) {
                        const url = images[0].url;
                        if (url.startsWith("data:")) {
                          const [meta, b64] = url.split(",");
                          const type = meta.match(/data:([^;]+)/)?.[1] ?? "image/jpeg";
                          const bin = atob(b64);
                          const bytes = new Uint8Array(bin.length);
                          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                          const blob = new Blob([bytes], { type });
                          const href = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = href;
                          a.download = "novanexus-image." + (type.includes("png") ? "png" : "jpg");
                          a.click();
                          URL.revokeObjectURL(href);
                        } else {
                          window.open(url, "_blank", "noopener");
                        }
                      } else {
                        download(
                          kind === "deck" ? "novanexus-deck.html" : kind === "site" ? "site.html" : "design.html",
                          html,
                          "text/html",
                        );
                      }
                    }}
                  >
                    <Download className="size-3.5" /> Download
                  </NeonButton>
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {kind === "image"
                  ? "Images are generated on demand and stored inline. Free tier means queueing and occasional retries — that is a provider limit, not a bug."
                  : "HTML output runs in a sandboxed preview. Download it and open in any browser — no build step, no dependencies."}
              </p>
            </div>
          </Panel>

          <Panel title="Library" hint={items?.length ? `${items.length} saved` : undefined}>
            <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
              {items?.length === 0 && (
                <p className="text-xs text-muted-foreground">Nothing saved yet.</p>
              )}
              {items?.map((it) => (
                <div
                  key={it._id}
                  className="group flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-2"
                >
                  <span className="flex size-7 items-center justify-center rounded-md bg-white/5 text-indigo-300">
                    {it.kind === "image" ? <ImageIcon className="size-3.5" /> : <Layers className="size-3.5" />}
                  </span>
                  <button
                    onClick={() => {
                      if (it.kind === "image") {
                        setKind("image");
                        setImages([{ url: it.content, via: "saved", model: "saved" }]);
                        setPrompt(it.prompt);
                        setHtml("");
                      } else {
                        setKind(it.kind as Kind);
                        setHtml(it.content);
                        setPrompt(it.prompt);
                        setImages([]);
                      }
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-xs font-medium">{it.title}</span>
                    <span className="block text-[10px] text-muted-foreground">
                      {it.kind} · {new Date(it.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    onClick={() => void removeItem({ id: it._id })}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete item"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {busy && (
            <Panel>
              <div className="flex items-center gap-2 text-xs text-indigo-200">
                <Loader2 className="size-4 animate-spin" />
                {kind === "image" ? "Rendering image…" : "Writing HTML…"}
              </div>
            </Panel>
          )}

          {!busy && !html && images.length === 0 && (
            <Empty
              icon={Wand2}
              title="Your canvas is empty"
              body="Pick a mode, write a brief, and generate. Images come from free FLUX providers; designs, decks and sites are complete HTML documents you can download and own."
            />
          )}

          {images.length > 0 && (
            <Panel title="Render" hint={note ?? undefined}>
              <div className="grid gap-3 sm:grid-cols-2">
                {images.map((img, i) => (
                  <figure key={i} className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
                    <img src={img.url} alt={`Generated ${i + 1}`} className="w-full object-cover" />
                    <figcaption className="flex items-center justify-between px-2.5 py-1.5 text-[10px] text-muted-foreground">
                      <span className="truncate">{img.model}</span>
                      <Badge tone="live">{img.via}</Badge>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </Panel>
          )}

          {html && (
            <Panel
              title="Preview"
              hint="sandboxed"
              actions={
                <Badge tone="muted">{kind === "deck" ? "← → to navigate" : "responsive"}</Badge>
              }
            >
              <div className="overflow-hidden rounded-xl border border-white/10 bg-white">
                <iframe
                  title="Generated preview"
                  srcDoc={html}
                  sandbox="allow-scripts allow-same-origin"
                  className="h-[520px] w-full"
                />
              </div>
            </Panel>
          )}
        </div>
      </div>
    </AppShell>
  );
}
