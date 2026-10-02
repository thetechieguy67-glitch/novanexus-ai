"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { PNG } from "pngjs";
import { encode as jpegEncode, decode as jpegDecode } from "jpeg-js";

// ---------------------------------------------------------------------------
// Media generation for NovaNexus V2.26 (V1):
// - Images: OpenRouter dedicated Image API (/api/v1/images) first; falls back
//   to a chat-completions multimodal request with modalities:["image","text"]
//   whose images arrive in choices[0].message.images[].image_url.url.
// - Video: a planner model writes a cinematic prompt (video-render models
//   render when the key holder's OpenRouter plan exposes them).
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_IMAGES_URL = "https://openrouter.ai/api/v1/images";

// Live, actually-existing OpenRouter image-output model used when the user's
// selected model cannot produce images itself.
const FALLBACK_IMAGE_MODEL = "google/gemini-2.5-flash-image";

// Display size guard: image data URLs count against the Convex 1MB document
// limit, so oversized generations are referenced instead of embedded.
const MAX_INLINE_IMAGE_CHARS = 950_000;

interface ORContentPart {
  type: string;
  text?: string;
  image_url?: { url: string };
}

async function callOpenRouter(
  model: string,
  messages: { role: string; content: string | ORContentPart[] }[],
  opts: { maxTokens?: number; modalities?: string[] } = {},
): Promise<{ content: string; images: string[] }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add your OpenRouter key in the project's Keys panel, then try again.",
    );
  }
  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: opts.maxTokens ?? 1500,
  };
  // Required for image-output chat models (e.g. Gemini 2.5 Flash Image);
  // without it OpenRouter returns text only.
  if (opts.modalities) body.modalities = opts.modalities;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.ai",
      "X-Title": "NovaNexus V2.26",
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        choices?: {
          message?: {
            content?: string | null;
            images?: { image_url?: { url?: string } }[];
          };
        }[];
        error?: { message?: string };
      }
    | null;
  if (!res.ok || !data) {
    throw new Error(
      data?.error?.message ?? "OpenRouter request failed (" + res.status + ")",
    );
  }
  const msg = data.choices?.[0]?.message;
  // Generated images arrive in message.images[].image_url.url (data URLs) —
  // NOT inside message.content, which is often an empty string.
  const images: string[] = [];
  for (const im of msg?.images ?? []) {
    const u = im.image_url?.url;
    if (u) images.push(u);
  }
  return { content: msg?.content ?? "", images };
}

/**
 * Dedicated Image API call. Returns image URLs (data:...;base64 or remote).
 * Throws on failure so the caller can fall back to the chat-completions path.
 */
async function callImageApi(
  model: string,
  prompt: string,
): Promise<string[]> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add your OpenRouter key in the project's Keys panel, then try again.",
    );
  }
  const res = await fetch(OPENROUTER_IMAGES_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.ai",
      "X-Title": "NovaNexus V2.26",
    },
    body: JSON.stringify({ model, prompt }),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        data?: { b64_json?: string; media_type?: string }[];
        error?: { message?: string };
      }
    | null;
  if (!res.ok || !data) {
    throw new Error(
      data?.error?.message ?? "Image request failed (" + res.status + ")",
    );
  }
  const out: string[] = [];
  for (const item of data.data ?? []) {
    if (item.b64_json) {
      out.push("data:" + (item.media_type ?? "image/png") + ";base64," + item.b64_json);
    }
  }
  return out;
}

/** Extract image URLs / data URLs from an OpenRouter chat reply. */
function extractImages(content: string): string[] {
  const out: string[] = [];
  for (const m of content.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g)) {
    out.push(m[1]);
  }
  if (out.length === 0) {
    for (const m of content.matchAll(
      /(https?:\/\/[^\s)"']+\.(?:png|jpe?g|webp|gif)(?:\?[^\s)"']*)?)/gi,
    )) {
      out.push(m[1]);
    }
  }
  for (const m of content.matchAll(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/gi)) {
    out.push(m[0]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Oversized data URLs blow past the Convex 1MB document limit, so a
// generation that comes back too large is decoded, box-downsampled and
// re-encoded as JPEG (pure-JS pngjs + jpeg-js) until it fits inline.
// ---------------------------------------------------------------------------
function resampleRgba(
  data: Uint8Array,
  w: number,
  h: number,
  tw: number,
  th: number,
): Buffer {
  const out = Buffer.alloc(tw * th * 4);
  for (let y = 0; y < th; y++) {
    const sy0 = Math.floor((y * h) / th);
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * h) / th));
    for (let x = 0; x < tw; x++) {
      const sx0 = Math.floor((x * w) / tw);
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * w) / tw));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = sy0; sy < sy1 && sy < h; sy++) {
        for (let sx = sx0; sx < sx1 && sx < w; sx++) {
          const i = (sy * w + sx) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; a += data[i + 3];
          n++;
        }
      }
      const o = (y * tw + x) * 4;
      if (n > 0) {
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
      }
    }
  }
  return out;
}

function shrinkDataUrl(url: string): string | null {
  try {
    const m = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=]+)$/.exec(url);
    if (!m) return null;
    const raw = Buffer.from(m[2], "base64");
    let w: number, h: number, rgba: Uint8Array;
    if (/png/i.test(m[1])) {
      const png = PNG.sync.read(raw);
      w = png.width; h = png.height; rgba = png.data;
    } else {
      const dec = jpegDecode(raw, { useTArray: true, maxMemoryUsageInMB: 512 });
      w = dec.width; h = dec.height; rgba = dec.data;
    }
    let scale = Math.min(1, 1024 / Math.max(w, h));
    for (let attempt = 0; attempt < 8; attempt++) {
      const tw = Math.max(1, Math.round(w * scale));
      const th = Math.max(1, Math.round(h * scale));
      const scaled = tw === w && th === h ? rgba : resampleRgba(rgba, w, h, tw, th);
      const enc = jpegEncode({ data: scaled, width: tw, height: th }, attempt < 3 ? 80 : 65);
      const out = "data:image/jpeg;base64," + enc.data.toString("base64");
      if (out.length <= MAX_INLINE_IMAGE_CHARS) return out;
      scale *= 0.75;
    }
    return null;
  } catch {
    return null;
  }
}

/** Downscale any image that would exceed the inline (Convex doc) limit. */
function fitImages(urls: string[]): string[] {
  return urls.map((u) =>
    u.length <= MAX_INLINE_IMAGE_CHARS ? u : (shrinkDataUrl(u) ?? u),
  );
}

interface GeneratedImage {
  url: string;
  via: "images-api" | "chat" | "fallback";
  model: string;
}

/**
 * Generate images: try the dedicated Image API, then chat-completions with
 * modalities, then the same chat path on a known image-capable model.
 */
async function generateImageUrls(
  modelSlug: string,
  prompt: string,
): Promise<{ images: GeneratedImage[]; note?: string }> {
  let apiError: string | undefined;
  const imgs = await callImageApi(modelSlug, prompt).catch((e: unknown) => {
    apiError = e instanceof Error ? e.message : String(e);
    return [] as string[];
  });
  if (imgs.length > 0) {
    return {
      images: fitImages(imgs).map((url) => ({ url, via: "images-api", model: modelSlug })),
    };
  }

  // Chat-completions multimodal path (e.g. Gemini image models, GPT-image
  // chat endpoints): request image output explicitly and read message.images.
  const reply = await callOpenRouter(
    modelSlug,
    [
      {
        role: "user",
        content:
          "Generate an image. Prompt: " +
          prompt +
          "\n\nReturn the image itself (do not describe it).",
      },
    ],
    { modalities: ["image", "text"], maxTokens: 4096 },
  );

  let images = fitImages([...reply.images, ...extractImages(reply.content)]);
  if (images.length === 0) {
    // The selected model cannot produce image output: retry on the dedicated
    // fallback image model through the Image API.
    images = fitImages(
      await callImageApi(FALLBACK_IMAGE_MODEL, prompt).catch((e: unknown) => {
        apiError ??= e instanceof Error ? e.message : String(e);
        return [] as string[];
      }),
    );
    if (images.length > 0) {
      return {
        images: images.map((url) => ({ url, via: "fallback", model: FALLBACK_IMAGE_MODEL })),
        note:
          "Generated with **" +
          FALLBACK_IMAGE_MODEL.split("/")[1] +
          "** because " +
          modelSlug +
          " can't output images.",
      };
    }
    // Last resort: chat modalities on the fallback model.
    const fbReply = await callOpenRouter(
      FALLBACK_IMAGE_MODEL,
      [{ role: "user", content: "Generate an image. Prompt: " + prompt }],
      { modalities: ["image", "text"], maxTokens: 4096 },
    );
    images = fitImages([...fbReply.images, ...extractImages(fbReply.content)]);
    if (images.length === 0) {
      throw new Error(
        "No image was returned." +
          (apiError ? " Image API: " + apiError + "." : "") +
          " The model replied: " +
          (reply.content || "(empty)").slice(0, 300),
      );
    }
    return {
      images: images.map((url) => ({ url, via: "fallback", model: FALLBACK_IMAGE_MODEL })),
      note: "Generated with **" + FALLBACK_IMAGE_MODEL.split("/")[1] + "**.",
    };
  }
  return { images: images.map((url) => ({ url, via: "chat", model: modelSlug })) };
}

/** Render generated images as markdown; oversized data URLs stay external. */
function renderImageMessage(result: { images: GeneratedImage[]; note?: string }): string {
  const parts: string[] = [];
  if (result.note) parts.push("*" + result.note + "*\n");
  const safe = result.images.filter((img) => img.url.length <= MAX_INLINE_IMAGE_CHARS);
  if (safe.length > 0) {
    parts.push(safe.map((img) => "![generated image](" + img.url + ")").join("\n\n"));
  } else {
    parts.push(
      "The image was generated successfully, but it is too large to embed in the chat. Use **Save to files** on a smaller generation or try a different style.",
    );
  }
  return parts.join("\n\n");
}

export const generateImage = action({
  args: {
    conversationId: v.id("conversations"),
    message: v.string(),
    modelSlug: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    await ctx.runMutation(internal.chatInternal.touchConversation, {
      id: args.conversationId,
      modelSlug: args.modelSlug,
    });
    await ctx.runMutation(internal.chatInternal.insertMessage, {
      conversationId: args.conversationId,
      role: "user",
      content: args.message,
    });
    const pendingId: Id<"messages"> = await ctx.runMutation(
      internal.chatInternal.insertMessage,
      {
        conversationId: args.conversationId,
        role: "assistant",
        content: "",
        pending: true,
        capability: "image",
        modelSlug: args.modelSlug,
      },
    );

    try {
      const result = await generateImageUrls(args.modelSlug, args.message);
      const content = renderImageMessage(result);
      const usedFallback = result.images[0]?.via === "fallback";
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content,
        artifactName: "image",
        artifactLanguage: "image",
        modelSlug: usedFallback ? result.images[0]?.model : undefined,
      });
    } catch (err) {
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content:
          "**Image generation failed** — " +
          (err instanceof Error ? err.message : "Unknown error") +
          "\n\nTry rephrasing your prompt, or pick an image model such as **Gemini 2.5 Flash Image** in the model picker.",
        isError: true,
      });
    }
  },
});

export const generateVideo = action({
  args: {
    conversationId: v.id("conversations"),
    message: v.string(),
    modelSlug: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    await ctx.runMutation(internal.chatInternal.touchConversation, {
      id: args.conversationId,
      modelSlug: args.modelSlug,
    });
    await ctx.runMutation(internal.chatInternal.insertMessage, {
      conversationId: args.conversationId,
      role: "user",
      content: args.message,
    });
    const pendingId: Id<"messages"> = await ctx.runMutation(
      internal.chatInternal.insertMessage,
      {
        conversationId: args.conversationId,
        role: "assistant",
        content: "",
        pending: true,
        capability: "video",
        modelSlug: args.modelSlug,
      },
    );

    const plannerMsgs = [
      {
        role: "system",
        content:
          "You are a video-prompt engineer. Turn the brief into ONE compact, cinematic video prompt (max 80 words): subject, action, camera movement, lighting, style, mood. Output only the prompt.",
      },
      { role: "user", content: args.message },
    ];

    try {
      const { content: prompt } = await callOpenRouter(args.modelSlug, plannerMsgs, {
        maxTokens: 300,
      });
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content:
          "**Video plan ready** — cinematic prompt generated:\n\n> " +
          prompt.trim() +
          "\n\n*Your cinematic prompt above is ready for any video pipeline.*",
        artifactName: "video-plan",
        artifactLanguage: "video",
      });
    } catch (err) {
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content: "**Model error** — " + (err instanceof Error ? err.message : "Unknown error"),
        isError: true,
      });
    }
  },
});
