"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

// ---------------------------------------------------------------------------
// Media generation for NovaNexus V2.26 (V1):
// - Images: via OpenRouter image-capable multimodal chat models.
// - Video: a planner model writes a cinematic prompt (video-render models
//   render when the key holder's OpenRouter plan exposes them).
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

interface ORContentPart {
  type: string;
  text?: string;
}

async function callOpenRouter(
  model: string,
  messages: { role: string; content: string | ORContentPart[] }[],
  opts: { maxTokens?: number } = {},
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add your OpenRouter key in the project's Keys panel, then try again.",
    );
  }
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://novanexus.app",
      "X-Title": "NovaNexus V2.26",
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: opts.maxTokens ?? 1500,
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
      }
    | null;
  if (!res.ok || !data) {
    throw new Error(
      data?.error?.message ?? "OpenRouter request failed (" + res.status + ")",
    );
  }
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Model returned an empty response.");
  return content;
}

/** Extract image URLs / data URLs from an OpenRouter reply. */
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

    const promptMsgs = [
      {
        role: "user",
        content:
          "Generate an image. Prompt: " +
          args.message +
          "\n\nRespond with the image itself, or a direct image URL in markdown.",
      },
    ];

    try {
      const reply = await callOpenRouter(args.modelSlug, promptMsgs, {
        maxTokens: 1500,
      });
      const images = extractImages(reply);
      if (images.length === 0) {
        await ctx.runMutation(internal.chatInternal.finalizeMessage, {
          pendingId,
          content: reply,
        });
        return;
      }
      const md = images.map((u) => "![generated image](" + u + ")").join("\n\n");
      await ctx.runMutation(internal.chatInternal.finalizeMessage, {
        pendingId,
        content: md,
        artifactName: "image",
        artifactLanguage: "image",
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
