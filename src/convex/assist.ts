"use node";

import { action } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import { getModelBySlug } from "../lib/models";

// ---------------------------------------------------------------------------
// One shared AI entry point for every NovaNexus module (Docs, Data, Studio,
// Voice, Translate, Assistants). It reuses the exact same provider routing as
// chat: OpenRouter first, Requesty as a relay, NVIDIA NIM for `nim/` slugs.
// Long-term memory is injected automatically so every module knows the user.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const REQUESTY_URL = "https://router.requesty.ai/v1/chat/completions";
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const NIM_PREFIX = "nim/";

interface Msg {
  role: string;
  content: string;
}

/**
 * Plain `Error`s lose their message on the way to the browser (the client only
 * ever sees "Server Error"), so every failure is re-thrown as a ConvexError and
 * logged here where the real cause is readable.
 */
function failure(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  console.error("[assist.ask] " + msg);
  throw new ConvexError(msg || "The model call failed.");
}

/** Reasoning models can spend the whole budget thinking and return nothing. */
function needsMoreRoom(data: {
  choices?: { message?: { content?: string | null; reasoning?: string | null } }[];
}): boolean {
  const m = data.choices?.[0]?.message;
  return !m?.content && !!m?.reasoning;
}

async function callOpenRouter(
  model: string,
  messages: Msg[],
  maxTokens: number,
  temperature: number,
): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set.");
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.ai",
      "X-Title": "NovaNexus OS",
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        choices?: { message?: { content?: string | null; reasoning?: string | null } }[];
        error?: { message?: string };
      }
    | null;
  if (!res.ok || !data) throw new Error(data?.error?.message ?? "OpenRouter " + res.status);
  const c = data.choices?.[0]?.message?.content;
  if (c) return c;
  if (needsMoreRoom(data)) {
    // Retry once with room for both the thinking and the actual answer.
    const retry = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://novanexus.ai",
        "X-Title": "NovaNexus OS",
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: Math.min(Math.max(maxTokens * 2, 4096), 16000),
        temperature,
      }),
    });
    const retryData = (await retry.json().catch(() => null)) as {
      choices?: { message?: { content?: string | null } }[];
      error?: { message?: string };
    } | null;
    const retryContent = retryData?.choices?.[0]?.message?.content;
    if (retryContent) return retryContent;
    throw new Error(
      retryData?.error?.message ??
        "The model used its whole token budget thinking and returned no answer. Try again, or pick a different model.",
    );
  }
  throw new Error("The model returned an empty response. Try again.");
}

async function callRequesty(
  model: string,
  messages: Msg[],
  maxTokens: number,
  temperature: number,
): Promise<string> {
  const key = process.env.REQUESTY_API_KEY;
  if (!key) throw new Error("REQUESTY_API_KEY is not set.");
  const res = await fetch(REQUESTY_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
  });
  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
    | null;
  if (!res.ok || !data) throw new Error(data?.error?.message ?? "Requesty " + res.status);
  const c = data.choices?.[0]?.message?.content;
  if (!c) throw new Error("The model returned an empty response. Try again.");
  return c;
}

async function callNvidia(
  model: string,
  messages: Msg[],
  maxTokens: number,
  temperature: number,
): Promise<string> {
  const key = process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY;
  if (!key) throw new Error("NVIDIA_API_KEY is not set.");
  const res = await fetch(NVIDIA_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
  });
  const data = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[]; detail?: unknown }
    | null;
  if (!res.ok || !data) throw new Error("NVIDIA " + res.status);
  const c = data.choices?.[0]?.message?.content;
  if (!c) throw new Error("The model returned no answer (it used the token budget on reasoning). Try again.");
  return c;
}

export const ask = action({
  args: {
    system: v.string(),
    messages: v.array(v.object({ role: v.string(), content: v.string() })),
    modelSlug: v.optional(v.string()),
    maxTokens: v.optional(v.number()),
    temperature: v.optional(v.number()),
    useMemory: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<string> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Your session expired — sign in again and retry.");

    let memory = "";
    if (args.useMemory !== false) {
      try {
        memory = await ctx.runQuery(internal.library.contextBlock, { userId });
      } catch (err) {
        // Memory is a bonus; never let it sink the actual request.
        console.error("[assist.ask] contextBlock failed: " + String(err));
      }
    }
    const system = memory ? args.system + "\n\n" + memory : args.system;
    const messages: Msg[] = [{ role: "system", content: system }, ...args.messages];

    const slug = args.modelSlug ?? "deepseek/deepseek-v4.1-flash";
    const model = getModelBySlug(slug);
    const maxTokens = args.maxTokens ?? model?.maxTokens ?? 2400;
    const temperature = args.temperature ?? model?.temperature ?? 0.6;

    try {
      if (slug.startsWith(NIM_PREFIX)) {
        return await callNvidia(slug.slice(NIM_PREFIX.length), messages, maxTokens, temperature);
      }
      try {
        return await callOpenRouter(slug, messages, maxTokens, temperature);
      } catch (orErr) {
        try {
          return await callRequesty(slug, messages, maxTokens, temperature);
        } catch {
          throw orErr;
        }
      }
    } catch (err) {
      failure(err);
    }
  },
});

