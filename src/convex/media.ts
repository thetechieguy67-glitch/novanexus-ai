"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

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
): Promise<string> {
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
      "HTTP-Referer": "https://novanexus.app",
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
  return data.choices?.[0]?.message?.content ?? "";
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
      "HTTP-Referer": "https://novanexus.app",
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
  const imgs = await callImageApi(modelSlug, prompt).catch(() => [] as string[]);
  if (imgs.length > 0) {
    return { images: imgs.map((url) => ({ url, via: "images-api", model: modelSlug })) };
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
    { modalities: ["image", "text"], maxTokens: 1500 },
  );

  let images = extractImages(reply);
  if (images.length === 0) {
    // The selected model cannot produce image output: retry on the dedicated
    // fallback image model through the Image API.
    images = await callImageApi(FALLBACK_IMAGE_MODEL, prompt).catch(() => [] as string[]);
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
      { modalities: ["image", "text"], maxTokens: 1500 },
    );
    images = extractImages(fbReply);
    if (images.length === 0) {
      throw new Error(
        "No image was returned. The model replied: " + reply.slice(0, 300),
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
      const prompt = await callOpenRouter(args.modelSlug, plannerMsgs, {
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
