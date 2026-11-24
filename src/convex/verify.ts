"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// ---------------------------------------------------------------------------
// Nexus Response Verification.
//
// Three real steps, no fabrication:
//   1. extract 2-5 checkable factual claims from the assistant message;
//   2. look each claim up on Wikipedia (free, key-less) and record the article;
//   3. ask a model to judge each claim *against that retrieved extract only*.
//
// Verdicts are therefore grounded in a retrieved source, and every row carries
// the URL so the user can check the checker. Claims Wikipedia cannot match are
// reported as "no source found" rather than scored.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "deepseek/deepseek-v4.1-flash";

interface Msg {
  role: string;
  content: string;
}

async function callOnce(system: string, user: string, maxTokens: number, temperature: number) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set.");
  const messages: Msg[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.ai",
      "X-Title": "NovaNexus Verify",
    },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: maxTokens, temperature }),
  });
  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
    | null;
  if (!res.ok) throw new Error(data?.error?.message ?? "Verification model failed (" + res.status + ")");
  return data?.choices?.[0]?.message?.content ?? "";
}

/**
 * Some providers occasionally return an empty content field (typically when a
 * reasoning model spends its budget thinking). Retry once with a stricter
 * instruction so a null completion never surfaces as a confusing success.
 */
async function chat(system: string, user: string, maxTokens: number, temperature = 0.2) {
  const first = await callOnce(system, user, maxTokens, temperature);
  if (first.trim()) return first;
  const retry = await callOnce(
    system + "\n\nDo not reason in the answer channel. Reply with the JSON payload only.",
    user,
    Math.max(maxTokens, 2400),
    0,
  );
  if (!retry.trim()) throw new Error("The verification model returned an empty response. Try again.");
  return retry;
}

function parseJson<T>(raw: string): T | null {
  const start = raw.search(/[[{]/);
  if (start < 0) return null;
  const end = Math.max(raw.lastIndexOf("]"), raw.lastIndexOf("}"));
  if (end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

async function wikipediaFor(claim: string) {
  const query = encodeURIComponent(claim.slice(0, 200));
  const searchUrl =
    "https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=" +
    query;
  const res = await fetch(searchUrl, { headers: { "User-Agent": "NovaNexus/2.27" } });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as
    | { query?: { search?: { title?: string }[] } }
    | null;
  const title = data?.query?.search?.[0]?.title;
  if (!title) return null;
  const summaryRes = await fetch(
    "https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title),
    { headers: { "User-Agent": "NovaNexus/2.27" } },
  );
  if (!summaryRes.ok) return null;
  const summary = (await summaryRes.json().catch(() => null)) as
    | { extract?: string; content_urls?: { desktop?: { page?: string } } }
    | null;
  if (!summary?.extract) return null;
  return {
    title,
    url: summary.content_urls?.desktop?.page ?? "https://en.wikipedia.org/wiki/" + encodeURIComponent(title),
    extract: summary.extract.slice(0, 400),
  };
}

export const check = action({
  args: { text: v.string() },
  handler: async (ctx, { text }): Promise<string> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const body = text.trim();
    if (body.length < 20) throw new Error("There is not enough text to verify.");

    const extracted = await chat(
      "You extract checkable factual claims from an AI answer. " +
        'Reply with ONLY a JSON array of 2 to 5 short strings, e.g. ["claim one","claim two"]. ' +
        "A claim must be a factual assertion that a reference work could confirm or deny. " +
        "Skip opinions, advice, code, arithmetic and anything about the assistant itself. " +
        "If the text contains no checkable facts, reply with [].",
      body.slice(0, 8000),
      500,
    );
    const claims = parseJson<string[]>(extracted)?.filter((c) => typeof c === "string" && c.trim()).slice(0, 5) ?? [];

    if (claims.length === 0) {
      return JSON.stringify({ claims: [], note: "No checkable factual claims were found in this answer." });
    }

    const sources = await Promise.all(claims.map((c) => wikipediaFor(c).catch(() => null)));

    const evidenceBlock = claims
      .map((claim, i) => {
        const s = sources[i];
        return (
          `CLAIM ${i + 1}: ${claim}\n` +
          (s
            ? `SOURCE (${s.title}): ${s.extract}`
            : "SOURCE: none found on Wikipedia")
        );
      })
      .join("\n\n");

    let verdicts: { verdict?: string; evidence?: string; explanation?: string }[] = [];
    if (sources.some(Boolean)) {
      const judged = await chat(
        "You are a careful fact-checker. For each numbered claim you receive a Wikipedia extract. " +
          "Judge ONLY against that extract. Reply with ONLY a JSON array, one object per claim, in order: " +
          '[{"verdict":"supported|partial|unsupported|unclear","evidence":"verbatim short quote from the source, or empty","explanation":"one sentence"}] ' +
          'Use "unclear" when the extract does not address the claim. Never add outside knowledge. ' +
          "Current date (UTC): " +
          new Date().toUTCString() +
          ".",
        evidenceBlock,
        1400,
      );
      verdicts = parseJson<{ verdict?: string; evidence?: string; explanation?: string }[]>(judged) ?? [];
    }

    const rows = claims.map((claim, i) => {
      const source = sources[i];
      const v = verdicts[i];
      return {
        claim,
        verdict: source ? (v?.verdict ?? "unclear") : "no-source",
        evidence: v?.evidence ?? "",
        explanation: v?.explanation ?? (source ? "" : "No Wikipedia article matched this claim."),
        sourceTitle: source?.title ?? null,
        sourceUrl: source?.url ?? null,
      };
    });

    return JSON.stringify({ claims: rows, method: "Wikipedia + grounded model judgement" });
  },
});
