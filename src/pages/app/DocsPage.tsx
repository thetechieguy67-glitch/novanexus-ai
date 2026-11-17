import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import { FileText, Loader2, Send, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, inputClass, NeonButton, PageHeader, Panel } from "./kit";

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = (worker as { default: string }).default;
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const chunks: string[] = [];
  const pages = Math.min(doc.numPages, 120);
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((it) => ("str" in it ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) chunks.push(`--- page ${i} ---\n${text}`);
  }
  return chunks.join("\n\n");
}

/**
 * Deterministic sentence-level comparison. Runs entirely in the browser, so the
 * overlap numbers are reproducible and not a model's guess.
 */
function sentenceSet(input: string): Set<string> {
  return new Set(
    input
      .toLowerCase()
      .replace(/\s+/g, " ")
      .split(/\. |! |\? |\n/)
      .map((s) => s.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim())
      .filter((s) => s.split(" ").length >= 6),
  );
}

export default function DocsPage() {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const ask = useAction(api.assist.ask);
  const saveDoc = useMutation(api.library.saveDocument);
  const docs = useQuery(api.library.listDocuments);
  const removeDoc = useMutation(api.library.deleteDocument);
  const [openId, setOpenId] = useState<Id<"documents"> | null>(null);
  const [cmpA, setCmpA] = useState<string>("");
  const [cmpB, setCmpB] = useState<string>("");
  const [cmpReport, setCmpReport] = useState("");
  const [cmpBusy, setCmpBusy] = useState(false);
  const [cmpError, setCmpError] = useState("");

  async function readFile(file: File) {
    setExtracting(true);
    setError("");
    setAnswer("");
    try {
      const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
      const content = isPdf ? await extractPdf(file) : await file.text();
      if (!content.trim()) throw new Error("No text could be extracted (is it a scanned PDF?)");
      setText(content);
      setName(file.name);
      await saveDoc({ name: file.name, text: content });
      toast.success(`Extracted ${content.length.toLocaleString()} characters`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not read that file";
      setError(message);
      toast.error(message);
    } finally {
      setExtracting(false);
    }
  }

  async function explain() {
    const q = question.trim();
    if (!q) {
      toast.error("Ask a question about the document.");
      return;
    }
    if (!text) {
      toast.error("Load a document first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const out = await ask({
        system:
          "You are a document analyst. Answer using ONLY the document text provided. Quote short exact phrases when useful and " +
          "cite page markers (--- page N ---) when present. If the answer is not in the document, say clearly that it is not there. " +
          "Answer in Markdown.",
        messages: [
          {
            role: "user",
            content:
              "DOCUMENT (" + name + "):\n" +
              text.slice(0, 60_000) +
              "\n\nQUESTION: " +
              q,
          },
        ],
        maxTokens: 2000,
        temperature: 0.2,
      });
      setAnswer(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Analysis failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const docA = docs?.find((d) => d._id === cmpA);
  const docB = docs?.find((d) => d._id === cmpB);
  const metrics =
    docA && docB
      ? (() => {
          const A = sentenceSet(docA.text);
          const B = sentenceSet(docB.text);
          const shared = [...A].filter((s) => B.has(s)).length;
          return {
            a: A.size,
            b: B.size,
            shared,
            overlap: Math.round((shared / Math.max(1, Math.min(A.size, B.size))) * 100),
          };
        })()
      : null;

  async function compareDocs() {
    if (!docA || !docB) {
      toast.error("Pick two saved documents to compare.");
      return;
    }
    setCmpBusy(true);
    setCmpError("");
    setCmpReport("");
    try {
      const out = await ask({
        system:
          "You compare two documents. Answer in Markdown with exactly these six headings, in order: " +
          "## Shared ground, ## Contradictions or differences, ## Unique to A, ## Unique to B, ## Which to trust, ## Recommendation. " +
          "Keep each section under 120 words. Quote at most three short exact phrases per section as evidence, in double quotes. " +
          "Only claim a difference that the text supports; if the documents are unrelated, say so in one line and stop.",
        messages: [
          {
            role: "user",
            content:
              "DOCUMENT A: " + docA.name + "\n" + docA.text.slice(0, 30_000) +
              "\n\nDOCUMENT B: " + docB.name + "\n" + docB.text.slice(0, 30_000),
          },
        ],
        maxTokens: 2600,
        temperature: 0.2,
      });
      setCmpReport(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Comparison failed";
      setCmpError(message);
      toast.error(message);
    } finally {
      setCmpBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Documents"
        title="PDF & document intelligence"
        subtitle="Text is extracted in your browser with pdf.js, saved to your account, then answered against with citations. Scanned image-only PDFs need OCR and will be reported as such."
        icon={FileText}
        actions={<Badge tone="live">Local extraction</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Panel title="Load document">
            <div className="space-y-3">
              <button
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void readFile(f);
                }}
                disabled={extracting}
                className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-7 text-center transition-colors hover:border-indigo-400/50 disabled:opacity-60"
              >
                {extracting ? (
                  <Loader2 className="size-5 animate-spin text-primary" />
                ) : (
                  <Upload className="size-5 text-primary" />
                )}
                <span className="text-xs font-medium">
                  {extracting ? "Extracting…" : "Choose or drop PDF / TXT / MD"}
                </span>
                <span className="text-[10px] text-muted-foreground">up to 120 pages</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void readFile(f);
                }}
              />
              {name && (
                <p className="truncate text-[11px] text-muted-foreground">
                  <span className="text-foreground">{name}</span> · {text.length.toLocaleString()} chars
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Library" hint={docs?.length ? `${docs.length} saved` : undefined}>
            <div className="max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
              {docs?.length === 0 && <p className="text-xs text-muted-foreground">No documents yet.</p>}
              {docs?.map((d) => (
                <div
                  key={d._id}
                  className={
                    "group flex items-center gap-2 rounded-lg border px-2.5 py-2 " +
                    (openId === d._id
                      ? "border-primary/40 bg-primary/8"
                      : "border-border/70 bg-secondary/30")
                  }
                >
                  <button
                    onClick={() => {
                      setOpenId(d._id);
                      setName(d.name);
                      setText(d.text);
                      setAnswer("");
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-xs font-medium">{d.name}</span>
                    <span className="block text-[10px] text-muted-foreground">
                      {d.chars.toLocaleString()} chars · {new Date(d.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void removeDoc({ id: d._id });
                      if (openId === d._id) {
                        setOpenId(null);
                        setText("");
                        setName("");
                      }
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete document"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {!text ? (
            <Empty
              icon={FileText}
              title="No document loaded"
              body="Load a PDF, text or markdown file. Extraction runs locally so the raw file never leaves your browser — only the text you choose to ask about is sent to the model."
            />
          ) : (
            <>
              <Panel title="Ask about it">
                <div className="space-y-2">
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    rows={3}
                    placeholder="Summarise section 2 and list every deadline mentioned."
                    className={inputClass}
                  />
                  {error && <ErrorNote message={error} />}
                  <NeonButton onClick={() => void explain()} loading={busy}>
                    <Send className="size-3.5" /> {busy ? "Reading…" : "Ask"}
                  </NeonButton>
                </div>
              </Panel>

              {(answer || busy) && (
                <Panel title="Answer">
                  {busy && !answer && <p className="text-xs text-primary">Searching the document…</p>}
                  {answer && <Markdown content={answer} />}
                </Panel>
              )}

              <Panel title="Extracted text" hint="first 4,000 characters">
                <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-muted-foreground">
                  {text.slice(0, 4000)}
                </pre>
              </Panel>
            </>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-8">
        <Panel title="Compare two documents" hint="sentence overlap is computed locally">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <select value={cmpA} onChange={(e) => setCmpA(e.target.value)} className={inputClass}>
              <option value="">Document A…</option>
              {docs?.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select value={cmpB} onChange={(e) => setCmpB(e.target.value)} className={inputClass}>
              <option value="">Document B…</option>
              {docs?.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <NeonButton
              onClick={() => void compareDocs()}
              loading={cmpBusy}
              disabled={!docA || !docB || cmpA === cmpB}
            >
              Compare
            </NeonButton>
          </div>

          {cmpA && cmpA === cmpB && (
            <p className="mt-2 text-[11px] text-muted-foreground">Pick two different documents.</p>
          )}

          {metrics && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "sentences in A", value: metrics.a },
                { label: "sentences in B", value: metrics.b },
                { label: "shared", value: metrics.shared },
                { label: "overlap", value: metrics.overlap + "%" },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-border/70 bg-secondary/30 px-2.5 py-2">
                  <p className="font-mono text-sm">{m.value}</p>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.label}</p>
                </div>
              ))}
            </div>
          )}

          {cmpError && <div className="mt-3"><ErrorNote message={cmpError} /></div>}

          {(cmpReport || (cmpBusy && !cmpReport)) && (
            <div className="mt-4 border-t border-border pt-3">
              {cmpBusy && !cmpReport && (
                <p className="text-xs text-primary">Comparing both documents…</p>
              )}
              {cmpReport && <Markdown content={cmpReport} />}
            </div>
          )}

          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            The overlap figure is a real Jaccard-style ratio of normalised sentences — it is not generated
            text. The written comparison is a model reading of both documents, so verify quoted phrases
            against the source.
          </p>
        </Panel>
      </div>
    </AppShell>
  );
}
