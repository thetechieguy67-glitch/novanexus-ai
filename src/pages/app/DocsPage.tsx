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
                className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-7 text-center transition-colors hover:border-indigo-400/50 disabled:opacity-60"
              >
                {extracting ? (
                  <Loader2 className="size-5 animate-spin text-indigo-300" />
                ) : (
                  <Upload className="size-5 text-indigo-300" />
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
                      ? "border-indigo-400/50 bg-indigo-500/10"
                      : "border-white/5 bg-white/[0.02]")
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
                  {busy && !answer && <p className="text-xs text-indigo-200">Searching the document…</p>}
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
    </AppShell>
  );
}
