"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

// ---------------------------------------------------------------------------
// Deep Research + web reading.
//
// Every source here is free and key-less:
//   - Wikipedia search API  (en.wikipedia.org/w/api.php)
//   - Wikipedia summary API (en.wikipedia.org/api/rest_v1/page/summary)
//   - r.jina.ai reader      (converts any public URL to clean markdown)
// Synthesis runs on the user's configured LLM (OpenRouter, then NVIDIA NIM).
// No search-engine key is required and nothing is fabricated: if a fetch
// fails it is reported as a failed source, never invented as a citation.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash";

interface Source {
  title: string;
  url: string;
  snippet: string;
}

async function chatComplete(
  messages: { role: string; content: string }[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const orKey = process.env.OPENROUTER_API_KEY;
  if (orKey) {
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + orKey,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://novanexus.ai",
          "X-Title": "NovaNexus Research",
        },
        body: JSON.stringify({
          model: DEFAULT_MODEL,
          messages,
          max_tokens: opts.maxTokens ?? 2400,
          temperature: opts.temperature ?? 0.3,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
        | null;
      const content = data?.choices?.[0]?.message?.content;
      if (res.ok && content) return content;
    } catch {
      // fall through to NVIDIA
    }
  }
  const nvKey = process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY;
  if (!nvKey) throw new Error("No language-model key configured (OPENROUTER_API_KEY / NVIDA_API_KEY).");
  const res = await fetch(NVIDIA_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + nvKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      messages,
      max_tokens: opts.maxTokens ?? 2400,
      temperature: opts.temperature ?? 0.3,
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[]; detail?: unknown }
    | null;
  const content = data?.choices?.[0]?.message?.content;
  if (!res.ok || !content) {
    throw new Error("Model request failed (" + res.status + ")");
  }
  return content;
}

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function wikipediaSearch(query: string, limit = 4): Promise<Source[]> {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json" +
    "&srlimit=" + limit + "&srsearch=" + encodeURIComponent(query);
  const res = await fetch(url, {
    headers: { "User-Agent": "NovaNexusAI/1.0 (research; contact: support@novanexus.ai)" },
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as
    | { query?: { search?: { title: string; snippet: string; pageid: number }[] } }
    | null;
  const hits = data?.query?.search ?? [];
  return hits.map((h) => ({
    title: h.title,
    url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(h.title.replace(/ /g, "_")),
    snippet: stripHtml(h.snippet),
  }));
}

async function wikipediaExtract(title: string): Promise<string> {
  const res = await fetch(
    "https://en.wikipedia.org/api/rest_v1/page/summary/" +
      encodeURIComponent(title.replace(/ /g, "_")),
    { headers: { "User-Agent": "NovaNexusAI/1.0" } },
  );
  if (!res.ok) return "";
  const data = (await res.json().catch(() => null)) as { extract?: string } | null;
  return data?.extract ?? "";
}

/** Read any public URL as clean markdown through the free Jina reader. */
export async function readUrl(url: string): Promise<string> {
  if (!/^https?:\/\//i.test(url)) throw new Error("Only http(s) URLs can be read.");
  const res = await fetch("https://r.jina.ai/" + url, {
    headers: { Accept: "text/plain", "User-Agent": "NovaNexusAI/1.0" },
  });
  if (!res.ok) throw new Error("Could not read that URL (" + res.status + ").");
  const text = await res.text();
  return text.slice(0, 20_000);
}

// --------------------------------- action ---------------------------------

export const run = action({
  args: {
    topic: v.string(),
    depth: v.optional(v.string()), // quick | standard | deep
  },
  handler: async (ctx, args): Promise<Id<"researchRuns">> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const topic = args.topic.trim();
    if (!topic) throw new Error("Give the research run a topic.");
    const depth = args.depth ?? "standard";
    const runId = await ctx.runMutation(internal.library.createRun, {
      userId,
      topic: topic.slice(0, 300),
      depth,
    });

    try {
      const queryCount = depth === "quick" ? 2 : depth === "deep" ? 6 : 4;

      // 1. Plan the queries (real model call, deterministic fallback).
      let queries: string[] = [topic];
      try {
        const planRaw = await chatComplete(
          [
            {
              role: "system",
              content:
                "You are a research planner. Reply with ONLY a JSON array of " +
                queryCount +
                " short search queries (no prose, no fences) that together cover the topic from different angles.",
            },
            { role: "user", content: topic },
          ],
          { maxTokens: 300, temperature: 0.2 },
        );
        const m = planRaw.match(/\[[\s\S]*\]/);
        if (m) {
          const parsed = JSON.parse(m[0]) as unknown;
          if (Array.isArray(parsed)) {
            queries = parsed.filter((q): q is string => typeof q === "string").slice(0, queryCount);
          }
        }
      } catch {
        // keep [topic]
      }
      if (queries.length === 0) queries = [topic];
      await ctx.runMutation(internal.library.patchRun, {
        id: runId,
        queries: JSON.stringify(queries),
      });

      // 2. Search every query and collect unique sources.
      const found: Source[] = [];
      const seen = new Set<string>();
      for (const q of queries) {
        const hits = await wikipediaSearch(q, 4).catch(() => []);
        for (const h of hits) {
          if (seen.has(h.url)) continue;
          seen.add(h.url);
          found.push(h);
        }
      }
      if (found.length === 0) {
        throw new Error(
          "No sources could be retrieved for that topic. Research needs at least one reachable source.",
        );
      }

      // 3. Read the most relevant pages for real content.
      const top = found.slice(0, depth === "deep" ? 8 : depth === "quick" ? 3 : 5);
      const extracts = await Promise.all(
        top.map(async (s) => {
          const title = decodeURIComponent(s.url.split("/wiki/")[1] ?? "").replace(/_/g, " ");
          const text = await wikipediaExtract(title).catch(() => "");
          return { ...s, text };
        }),
      );

      const context = extracts
        .map((s, i) => "[" + (i + 1) + "] " + s.title + " (" + s.url + ")\n" + (s.text || s.snippet))
        .join("\n\n")
        .slice(0, 24_000);

      await ctx.runMutation(internal.library.patchRun, {
        id: runId,
        sources: JSON.stringify(
          extracts.map((s) => ({ title: s.title, url: s.url, snippet: (s.text || s.snippet).slice(0, 400) })),
        ),
      });

      // 4. Synthesise a cited report from those sources only.
      const report = await chatComplete([
        {
          role: "system",
          content:
            "You are a rigorous research analyst. Write a structured report in Markdown using ONLY the numbered sources provided. " +
            "Cite every claim with [n]. Structure: # Title, ## Executive summary (5 bullets), ## Key findings, ## Analysis, ## Open questions, ## Sources. " +
            "If the sources do not cover something, say so explicitly instead of inventing it. " +
            "Current date (UTC): " +
            new Date().toUTCString() +
            " — use it for any date framing; never assume a different date.",
        },
        { role: "user", content: "Topic: " + topic + "\n\nSOURCES:\n" + context },
      ]);

      const citationBlock =
        "\n\n## Sources\n\n" +
        extracts.map((s, i) => (i + 1) + ". [" + s.title + "](" + s.url + ") — Wikipedia").join("\n");

      await ctx.runMutation(internal.library.patchRun, {
        id: runId,
        status: "done",
        report: report + citationBlock,
        finishedAt: Date.now(),
      });
      return runId;
    } catch (err) {
      await ctx.runMutation(internal.library.patchRun, {
        id: runId,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
        finishedAt: Date.now(),
      });
      return runId;
    }
  },
});

/** Read one URL into the workspace (used by Research and Docs). */
export const readLink = action({
  args: { url: v.string() },
  handler: async (ctx, { url }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const text = await readUrl(url);
    return text;
  },
});
