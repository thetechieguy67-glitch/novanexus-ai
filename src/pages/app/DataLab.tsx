import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import { useAction } from "convex/react";
import { BarChart3, FileSpreadsheet, Sparkles, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

interface Parsed {
  headers: string[];
  rows: Record<string, string>[];
}

function parseCsv(text: string): Parsed {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) return { headers: [], rows: [] };
  const lines: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      lines.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") field += ch;
  }
  row.push(field);
  lines.push(row);
  const headers = (lines.shift() ?? []).map((h, i) => h.trim() || `column_${i + 1}`);
  const rows = lines
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
  return { headers, rows };
}

const num = (v: string) => {
  const n = Number(String(v).replace(/[$,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

const PALETTE = ["#38bdf8", "#818cf8", "#e879f9", "#34d399", "#fbbf24", "#fb7185"];

export default function DataLab() {
  const [raw, setRaw] = useState("");
  const [name, setName] = useState("dataset.csv");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [xKey, setXKey] = useState("");
  const [yKey, setYKey] = useState("");
  const [chart, setChart] = useState<"bar" | "line" | "area" | "pie">("bar");
  const [analysis, setAnalysis] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const ask = useAction(api.assist.ask);

  const numericColumns = useMemo(() => {
    if (!parsed) return [] as string[];
    return parsed.headers.filter((h) => parsed.rows.slice(0, 50).some((r) => num(r[h]) !== null));
  }, [parsed]);

  function load(text: string, filename: string) {
    const p = parseCsv(text);
    if (p.headers.length === 0) {
      toast.error("That file has no rows.");
      return;
    }
    setParsed(p);
    setName(filename);
    setAnalysis("");
    setError("");
    setXKey(p.headers[0]);
    const numeric = p.headers.filter((h) => p.rows.slice(0, 50).some((r) => num(r[h]) !== null));
    setYKey(numeric[0] ?? p.headers[1] ?? p.headers[0]);
    toast.success(`Loaded ${p.rows.length} rows × ${p.headers.length} columns`);
  }

  async function readFile(file: File) {
    const text = await file.text();
    setRaw(text.slice(0, 200_000));
    load(text, file.name);
  }

  const chartData = useMemo(() => {
    if (!parsed || !xKey || !yKey) return [];
    return parsed.rows.slice(0, 80).map((r) => ({
      name: r[xKey]?.slice(0, 18) || "(blank)",
      value: num(r[yKey]) ?? 0,
    }));
  }, [parsed, xKey, yKey]);

  const columnStats = useMemo(() => {
    if (!parsed || !yKey) return null;
    const values = parsed.rows.map((r) => num(r[yKey])).filter((v): v is number => v !== null);
    if (values.length === 0) return null;
    const sum = values.reduce((a, b) => a + b, 0);
    const sorted = [...values].sort((a, b) => a - b);
    return {
      count: values.length,
      total: sum,
      mean: sum / values.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      median: sorted[Math.floor(sorted.length / 2)],
    };
  }, [parsed, yKey]);

  async function analyse() {
    if (!parsed) return;
    setBusy(true);
    setError("");
    try {
      const sample = parsed.rows.slice(0, 40);
      const summary = {
        file: name,
        rows: parsed.rows.length,
        columns: parsed.headers,
        numericColumns,
        sample,
        stats: columnStats,
      };
      const out = await ask({
        system:
          "You are a data analyst. Given a CSV dataset summary, produce a sharp Markdown analysis: ## What this data is, " +
          "## Key numbers (bullets), ## Patterns and outliers, ## Recommended next questions. Ground every number in the data provided. " +
          "If the data is too sparse to conclude something, say so plainly.",
        messages: [
          {
            role: "user",
            content:
              "Dataset summary (JSON):\n" + JSON.stringify(summary).slice(0, 12_000),
          },
        ],
        maxTokens: 1800,
        temperature: 0.3,
      });
      setAnalysis(out);
      toast.success("Analysis ready");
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
        eyebrow="Data Lab"
        title="Spreadsheet → insight"
        subtitle="Drop a CSV, get real charts and a grounded analysis. Parsing happens in your browser; only a compact summary is sent to the model."
        icon={BarChart3}
        actions={<Badge tone="live">Local parsing</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Panel title="Load data">
            <div className="space-y-3">
              <button
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void readFile(f);
                }}
                className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-7 text-center transition-colors hover:border-indigo-400/50"
              >
                <Upload className="size-5 text-indigo-300" />
                <span className="text-xs font-medium">Choose or drop a .csv</span>
                <span className="text-[10px] text-muted-foreground">stays on your device</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void readFile(f);
                }}
              />
              <Field label="…or paste CSV">
                <textarea
                  value={raw}
                  onChange={(e) => setRaw(e.target.value)}
                  rows={5}
                  placeholder={"month,revenue,users\nJan,12000,340\nFeb,15500,410"}
                  className={inputClass + " font-mono text-[11px]"}
                />
              </Field>
              <NeonButton variant="ghost" className="w-full" onClick={() => load(raw, "pasted.csv")}>
                Parse pasted data
              </NeonButton>
            </div>
          </Panel>

          {parsed && (
            <Panel title="Shape">
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                  <dt className="text-[10px] text-muted-foreground">rows</dt>
                  <dd className="font-mono text-sm">{parsed.rows.length}</dd>
                </div>
                <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                  <dt className="text-[10px] text-muted-foreground">columns</dt>
                  <dd className="font-mono text-sm">{parsed.headers.length}</dd>
                </div>
                {columnStats && (
                  <>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                      <dt className="text-[10px] text-muted-foreground">mean · {yKey}</dt>
                      <dd className="font-mono text-sm">{columnStats.mean.toFixed(2)}</dd>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                      <dt className="text-[10px] text-muted-foreground">range</dt>
                      <dd className="font-mono text-sm">
                        {columnStats.min} – {columnStats.max}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          {!parsed && (
            <Empty
              icon={FileSpreadsheet}
              title="No dataset loaded"
              body="Load a CSV to see a preview, build charts from any numeric column, and have the model analyse the actual numbers."
            />
          )}

          {parsed && (
            <>
              <Panel
                title="Chart"
                actions={
                  <div className="flex gap-1">
                    {(["bar", "line", "area", "pie"] as const).map((c) => (
                      <button
                        key={c}
                        onClick={() => setChart(c)}
                        className={
                          "rounded-md px-2 py-1 text-[10px] capitalize transition-colors " +
                          (chart === c
                            ? "bg-indigo-500/20 text-indigo-200"
                            : "text-muted-foreground hover:text-foreground")
                        }
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                }
              >
                <div className="mb-3 grid grid-cols-2 gap-2">
                  <Field label="Label column">
                    <select value={xKey} onChange={(e) => setXKey(e.target.value)} className={inputClass}>
                      {parsed.headers.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Value column">
                    <select value={yKey} onChange={(e) => setYKey(e.target.value)} className={inputClass}>
                      {(numericColumns.length ? numericColumns : parsed.headers).map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {chart === "bar" ? (
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <Tooltip
                          contentStyle={{
                            background: "#0c0c16",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {chartData.map((_, i) => (
                            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    ) : chart === "line" ? (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <Tooltip
                          contentStyle={{
                            background: "#0c0c16",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Line type="monotone" dataKey="value" stroke="#818cf8" strokeWidth={2} dot={false} />
                      </LineChart>
                    ) : chart === "area" ? (
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="dl" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#818cf8" stopOpacity={0.6} />
                            <stop offset="100%" stopColor="#818cf8" stopOpacity={0.05} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                        <Tooltip
                          contentStyle={{
                            background: "#0c0c16",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Area type="monotone" dataKey="value" stroke="#818cf8" fill="url(#dl)" />
                      </AreaChart>
                    ) : (
                      <PieChart>
                        <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={100} label={false}>
                          {chartData.map((_, i) => (
                            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: "#0c0c16",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </Panel>

              <Panel
                title="Preview"
                hint={`first ${Math.min(10, parsed.rows.length)} rows`}
                actions={
                  <NeonButton onClick={() => void analyse()} loading={busy} variant="ghost">
                    <Sparkles className="size-3.5" /> Analyse
                  </NeonButton>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="text-muted-foreground">
                        {parsed.headers.map((h) => (
                          <th key={h} className="whitespace-nowrap px-2 py-1.5 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.rows.slice(0, 10).map((r, i) => (
                        <tr key={i} className="border-t border-white/5">
                          {parsed.headers.map((h) => (
                            <td key={h} className="max-w-[220px] truncate px-2 py-1.5 text-foreground/80">
                              {r[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              {error && <ErrorNote message={error} />}
              {(analysis || busy) && (
                <Panel title="Analysis">
                  {busy && !analysis && (
                    <p className="text-xs text-indigo-200">Reading the numbers…</p>
                  )}
                  {analysis && <Markdown content={analysis} />}
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
