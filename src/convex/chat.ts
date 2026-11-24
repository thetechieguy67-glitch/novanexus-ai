"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  getModelBySlug,
  type ModelCapability,
} from "../lib/models";
import { normalizeKey } from "./keyUtil";

// ---------------------------------------------------------------------------
// OpenRouter bridge for NovaNexus V2.26.
// One action handles text, code, websites, vision and the media-planning
// capabilities (image/video/audio prompt design + file creation).
// Messages persist via internal mutations in chatInternal.ts.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

const SYSTEM_BASE = [
  "You are NovaNexus V2.27, an advanced multi-model AI workspace built on OpenRouter.",
  "NovaNexus was founded by Sarvang Nagar. When asked who founded, built or owns NovaNexus, credit Sarvang Nagar as the founder; never name anyone else.",
  "You can write and discuss anything: text, ideas, code, websites, documents, audio concepts and media prompts.",
  "Be helpful, precise and conversational. Format answers in clean Markdown (headings, lists, tables, fenced code blocks with language tags).",
  "When the user asks for a file, code or a website, produce complete, working content inside fenced code blocks and keep prose brief.",
].join("\n");

const CAPABILITY_INSTRUCTIONS: Record<ModelCapability, string> = {
  text: "Focus on high-quality written content and clear explanations.",
  code: "The user selected your coding profile: give production-quality, complete, runnable code with brief explanations.",
  web: "The user is building a website: return one complete, self-contained HTML file (inline CSS/JS, Tailwind CDN allowed) that runs when saved and opened in a browser.",
  reasoning: "Think through the problem step by step, then give a clear, structured final answer.",
  vision: "Analyze attached images carefully and answer precisely about them.",
  image: "You are an image-generation assistant. Treat the user's message as an image prompt and help them refine it into a vivid prompt (subject, style, lighting, mood, camera, quality). Note: actual images are produced by the dedicated Image capability, which renders the image directly — you can prepare prompts but cannot render pixels yourself.",
  video: "You are a video-prompt assistant. Treat the user's message as a video concept. Reply with ONLY a compact, comma-separated list of vivid English keywords and phrases describing scene, motion, camera movement, style, mood and lighting. No prose.",
  audio: "You are an audio-design assistant. Treat the user's message as an audio/music brief. Reply with ONLY a comma-separated list of English keywords describing genre, instruments, tempo, mood, structure and mix. No prose.",
  files: 'You are a file-creation assistant. Reply with ONLY minified JSON (no markdown fences) of shape {"file":{"name":"<filename with extension>","content":"<full file content>"}}. Keep the full file content as a single JSON string.',
};

interface ORContentPart {
  type: string;
  text?: string;
  image_url?: { url: string };
}

interface ORMessage {
  role: string;
  content: string | ORContentPart[];
}

/**
 * The model has no clock. Render the real one at request time, in the user's
 * own zone when the client tells us which zone that is.
 */
function clockLine(timeZone?: string): string {
  const now = new Date();
  let local = "";
  if (timeZone) {
    try {
      local = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        timeZoneName: "short",
      }).format(now);
    } catch {
      local = "";
    }
  }
  return (
    "Current date and time — read live at this request: " +
    (local || now.toUTCString()) +
    (local ? " (" + timeZone + ")" : " (UTC)") +
    ". UTC now is " +
    now.toUTCString() +
    ". Always answer date/time questions from this, use the user's local clock, and never assume another date."
  );
}

function buildMessages(
  history: { role: string; content: string }[],
  capability: ModelCapability,
  imageDataUrl?: string,
  memory?: string,
  timeZone?: string,
): ORMessage[] {
  const msgs: ORMessage[] = [
    {
      role: "system",
      content:
        SYSTEM_BASE +
        "\n\n" +
        clockLine(timeZone) +
        "\n\n" +
        CAPABILITY_INSTRUCTIONS[capability] +
        (memory ? "\n\n" + memory : ""),
    },
  ];

  const planner = capability === "image" || capability === "video" || capability === "audio";
  if (planner) {
    const last = history[history.length - 1]?.content ?? "Generate";
    msgs.push({
      role: "user",
      content: imageDataUrl
        ? [
            { type: "text", text: last },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ]
        : last,
    });
    return msgs;
  }

  for (const m of history) {
    if (m.role === "user" && imageDataUrl) {
      msgs.push({
        role: "user",
        content: [
          { type: "text", text: m.content },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ],
      });
      imageDataUrl = undefined; // attach only once
    } else {
      msgs.push({ role: m.role, content: m.content });
    }
  }
  return msgs;
}

function extractFileSpec(content: string): { name: string; content: string } | null {
  try {
    let text = content.trim();
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fence) text = fence[1].trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    const obj = JSON.parse(text.slice(start, end + 1)) as {
      file?: { name?: string; content?: string };
    };
    if (obj?.file?.name && typeof obj.file.content === "string") {
      return { name: obj.file.name, content: obj.file.content };
    }
  } catch {
    // fall through
  }
  return null;
}

function guessLanguage(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx",
    py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
    json: "json", md: "markdown", css: "css", html: "html",
    yml: "yaml", yaml: "yaml", sh: "bash", sql: "sql", txt: "text",
  };
  return map[ext] ?? "text";
}

function extractFirstCodeBlock(text: string): { lang: string; code: string } | null {
  const m = text.match(/```(\w*)\n([\s\S]*?)```/);
  return m ? { lang: m[1], code: m[2] } : null;
}

function extractCode(text: string, lang: string): string | null {
  const re = /```(\w*)\n([\s\S]*?)```/g;
  let best: { lang: string; code: string } | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[1].toLowerCase() === lang) return m[2].trim();
    if (!best || m[2].length > best.code.length) {
      best = { lang: m[1], code: m[2] };
    }
  }
  return best && best.lang === "" ? best.code.trim() : null;
}

type ORResponse = {
  choices?: { finish_reason?: string; message?: { content?: string; reasoning?: string } }[];
  error?: { message?: string; code?: number | string };
};

/** Turns a provider failure into something a person can act on. */
function providerError(provider: string, status: number, data: ORResponse | null): Error {
  const raw = data?.error?.message ?? "";
  if (status === 401 || /user not found|invalid api key|no auth credentials/i.test(raw)) {
    return new Error(
      `${provider} rejected the API key (401 ${raw || "User not found"}). The key may be expired, revoked, or saved with a stray character — re-enter it in the Keys panel, then run Settings → Provider health.`,
    );
  }
  if (status === 402) {
    return new Error(`${provider} has no credit left (402 ${raw || "payment required"}).`);
  }
  if (status === 429) {
    return new Error(`${provider} rate-limited this request (429 ${raw || "too many requests"}). Wait a moment and retry.`);
  }
  if (status === 404 || /not found|no endpoints/i.test(raw)) {
    return new Error(`${provider} could not serve that model (${status} ${raw || "not found"}).`);
  }
  return new Error(`${provider} request failed (${status})${raw ? ` — ${raw}` : ""}`);
}

// Speed budget: a provider that hasn't answered in this long is not going to
// feel responsive, so we abort and let the fallback chain take over.
const REQUEST_TIMEOUT_MS = 90_000;

/** Every gateway call is time-boxed, and the failure names the real reason. */
async function postJSON(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  label: string,
): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")
    ) {
      throw new Error(
        `${label} did not answer within ${REQUEST_TIMEOUT_MS / 1000}s. That provider is slow right now — try again, or pick a faster model.`,
      );
    }
    throw new Error(
      `${label} request failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

async function callOpenRouter(
  model: string,
  messages: ORMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const apiKey = normalizeKey(process.env.OPENROUTER_API_KEY);
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add your OpenRouter key in the project's Keys panel, then try again.",
    );
  }

  const res = await postJSON(
    OPENROUTER_URL,
    {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.ai",
      "X-Title": "NovaNexus V2.27",
    },
    {
      model,
      messages,
      max_tokens: opts.maxTokens ?? 2048,
      temperature: opts.temperature ?? 0.7,
      // Keep thinking short: reasoning tokens are latency the user just waits
      // through, and the hidden analysis rarely changes the answer.
      reasoning: { effort: "low" },
    },
    "OpenRouter",
  );

  const data = (await res.json().catch(() => null)) as ORResponse | null;

  if (!res.ok || !data) throw providerError("OpenRouter", res.status, data);
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  if (!content) {
    // Reasoning models can spend the whole budget on reasoning and return an
    // empty message. Retry once with a bigger budget before failing.
    if (choice?.message?.reasoning || choice?.finish_reason === "length") {
      const retry = await postJSON(
        OPENROUTER_URL,
        {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://novanexus.ai",
          "X-Title": "NovaNexus V2.27",
        },
        {
          model,
          messages,
          max_tokens: Math.max(2048, (opts.maxTokens ?? 2048) * 2),
          temperature: opts.temperature ?? 0.7,
          reasoning: { effort: "low" },
        },
        "OpenRouter",
      );
      const retryData = (await retry.json().catch(() => null)) as ORResponse | null;
      if (!retry.ok || !retryData) throw providerError("OpenRouter", retry.status, retryData);
      const retryContent = retryData.choices?.[0]?.message?.content;
      if (retryContent) return retryContent;
    }
    throw new Error("The model returned no text (it may have spent the whole budget on reasoning). Try again or pick another model.");
  }
  return content;
}

// ---------------------------------------------------------------------------
// Requesty gateway (OpenAI-compatible) — automatic fallback used only when
// OpenRouter fails and REQUESTY_API_KEY is set. Model slugs are shared with
// OpenRouter; if Requesty doesn't know a slug we surface OpenRouter's error.
// ---------------------------------------------------------------------------
const REQUESTY_URL = "https://router.requesty.ai/v1/chat/completions";

async function callRequesty(
  model: string,
  messages: ORMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const apiKey = normalizeKey(process.env.REQUESTY_API_KEY);
  if (!apiKey) {
    throw new Error(
      "REQUESTY_API_KEY is not set. Add your Requesty key in the project's Keys panel.",
    );
  }

  const res = await postJSON(
    REQUESTY_URL,
    { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    {
      model,
      messages,
      max_tokens: opts.maxTokens ?? 2048,
      temperature: opts.temperature ?? 0.7,
    },
    "Requesty",
  );

  const data = (await res.json().catch(() => null)) as
    | {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
      }
    | null;

  if (!res.ok || !data) throw providerError("Requesty", res.status, data as ORResponse);
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Requesty returned an empty response.");
  return content;
}

// ---------------------------------------------------------------------------
// NVIDIA NIM (OpenAI-compatible). Models whose slug starts with `nim/` are
// served here instead of OpenRouter, so they work on the NVIDIA key alone.
// Enabled by NVIDA_API_KEY (or NVIDIA_API_KEY if that spelling is set).
// ---------------------------------------------------------------------------
const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const NIM_PREFIX = "nim/";
// Verified live against the configured NIM key; the old DeepSeek NIM slug hit
// end-of-life on 2026-11-16 and returned HTTP 410.
const NIM_FALLBACK_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";

async function callNvidia(
  model: string,
  messages: ORMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const apiKey = normalizeKey(process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY);
  if (!apiKey) {
    throw new Error(
      "NVIDIA_API_KEY is not set. Add your NVIDIA NIM key in the project's Keys panel.",
    );
  }

  const res = await postJSON(
    NVIDIA_CHAT_URL,
    {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    {
      model,
      messages,
      max_tokens: opts.maxTokens ?? 2048,
      temperature: opts.temperature ?? 0.7,
    },
    "NVIDIA NIM",
  );

  const data = (await res.json().catch(() => null)) as
    | {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
        detail?: unknown;
      }
    | null;

  if (!res.ok || !data) {
    throw providerError("NVIDIA NIM", res.status, (data as ORResponse) ?? null);
  }
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("NVIDIA returned an empty response.");
  return content;
}

export const send = action({
  args: {
    conversationId: v.id("conversations"),
    message: v.string(),
    modelSlug: v.string(),
    capability: v.string(),
    imageDataUrl: v.optional(v.string()),
    resendOnly: v.optional(v.boolean()),
    timeZone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const resend = args.resendOnly === true;
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    const model = getModelBySlug(args.modelSlug);
    const capability = (
      model && model.capabilities.includes(args.capability as ModelCapability)
        ? args.capability
        : model
          ? model.capabilities[0]
          : "text"
    ) as ModelCapability;

    // Auto-title from the first user message
    const conv = await ctx.runQuery(internal.chatInternal.getConversation, {
      id: args.conversationId,
    });
    if (conv && (conv.title === "New chat" || !conv.title)) {
      const t =
        args.message.trim().slice(0, 48) +
        (args.message.trim().length > 48 ? "…" : "");
      await ctx.runMutation(internal.chatInternal.touchConversation, {
        id: args.conversationId,
        title: t || "New chat",
        modelSlug: args.modelSlug,
      });
    } else {
      await ctx.runMutation(internal.chatInternal.touchConversation, {
        id: args.conversationId,
        modelSlug: args.modelSlug,
      });
    }

    // Persist the user message (skipped when resending an existing one)
    if (!resend) {
      await ctx.runMutation(internal.chatInternal.insertMessage, {
        conversationId: args.conversationId,
        role: "user",
        content: args.message,
      });
    }

    // Working placeholder the UI can render immediately
    const pendingId: Id<"messages"> = await ctx.runMutation(
      internal.chatInternal.insertMessage,
      {
        conversationId: args.conversationId,
        role: "assistant",
        content: "",
        pending: true,
        capability,
        modelSlug: args.modelSlug,
      },
    );

    // Build context: last 16 messages
    const convMsgs = await ctx.runQuery(internal.chatInternal.listAllMessages, {
      conversationId: args.conversationId,
    });
    const history = convMsgs
      .filter((m) => m._id !== pendingId && !m.pending && !m.isError)
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      // Personal context: saved memory + custom instructions + response style.
      const memory = await ctx
        .runQuery(internal.library.contextBlock, { userId })
        .catch(() => "");
      const orMessages = buildMessages(
        history,
        capability,
        args.imageDataUrl,
        memory,
        args.timeZone,
      );
      const orOpts = {
        maxTokens: model?.maxTokens ?? 2048,
        temperature: model?.temperature ?? 0.7,
      };
      let reply: string;
      let fallbackNote = "";
      if (args.modelSlug.startsWith(NIM_PREFIX)) {
        // NVIDIA-hosted model: this slug only exists on the NIM endpoint.
        reply = await callNvidia(
          args.modelSlug.slice(NIM_PREFIX.length),
          orMessages,
          orOpts,
        );
      } else {
        try {
          reply = await callOpenRouter(args.modelSlug, orMessages, orOpts);
        } catch (orErr) {
          // Automatic fallback chain: Requesty first, then NVIDIA NIM for
          // auth/credit failures on the primary gateway. A working provider
          // beats an error bubble, as long as we name the model that answered.
          try {
            reply = await callRequesty(args.modelSlug, orMessages, orOpts);
          } catch {
            const nvKey = normalizeKey(
              process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY,
            );
            const authFailure =
              orErr instanceof Error &&
              /(\b401\b|\b402\b|rejected the API key|no credit|user not found)/i.test(
                orErr.message,
              );
            if (!nvKey || !authFailure) throw orErr;
            reply = await callNvidia(
              NIM_FALLBACK_MODEL,
              orMessages,
              { ...orOpts, maxTokens: Math.max(1024, orOpts.maxTokens) },
            );
            fallbackNote =
              "> **Fallback answer** — OpenRouter could not serve `" +
              args.modelSlug +
              "` (`" +
              (orErr instanceof Error ? orErr.message : "auth failed").slice(0, 160) +
              "`). This reply comes from `nim/" +
              NIM_FALLBACK_MODEL +
              "` on your NVIDIA key. Open **Settings → Provider health** to fix the primary key.\n\n";
          }
        }
      }

      let finalContent = fallbackNote + reply;
      let artifactName: string | undefined;
      let artifactLanguage: string | undefined;
      let savedFileId: string | undefined;

      if (capability === "files") {
        const spec = extractFileSpec(reply);
        if (spec) {
          artifactName = spec.name;
          finalContent =
            "**File created:** `" +
            spec.name +
            "`\n\nPreview:\n\n```" +
            guessLanguage(spec.name) +
            "\n" +
            spec.content.slice(0, 4000) +
            (spec.content.length > 4000 ? "\n… (truncated preview)" : "") +
            "\n```";
          savedFileId = await ctx.runMutation(
            internal.chatInternal.saveGeneratedFile,
            {
              name: spec.name,
              content: spec.content,
              conversationId: args.conversationId,
            },
          );
        }
      } else if (capability === "web") {
        const html = extractCode(reply, "html");
        if (html) {
          artifactName = "website.html";
          artifactLanguage = "html";
          savedFileId = await ctx.runMutation(
            internal.chatInternal.saveGeneratedFile,
            {
              name: "website.html",
              content: html,
              conversationId: args.conversationId,
            },
          );
        }
      } else if (capability === "code") {
        const firstBlock = extractFirstCodeBlock(reply);
        if (firstBlock) artifactLanguage = firstBlock.lang || undefined;
      }

      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content: finalContent,
        artifactName,
        artifactLanguage,
      });

      if (savedFileId) {
        await ctx.runMutation(internal.chatInternal.touchConversation, {
          id: args.conversationId,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown model error";
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content: "**Model error** — " + message,
        isError: true,
      });
    }
  },
});
