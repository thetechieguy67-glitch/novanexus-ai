"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { keyFingerprint, normalizeKey } from "./keyUtil";

/**
 * Live provider diagnostics. Every value here comes from a real authenticated
 * request to the provider at call time — nothing is inferred from config.
 */
export const providers = action({
  args: { model: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to run provider diagnostics.");

    const results: {
      provider: string;
      configured: boolean;
      ok: boolean;
      status: number;
      detail: string;
      fingerprint: string;
    }[] = [];

    // --- OpenRouter ---------------------------------------------------------
    const orKey = normalizeKey(process.env.OPENROUTER_API_KEY);
    let orOk = false;
    if (!orKey) {
      results.push({
        provider: "OpenRouter",
        configured: false,
        ok: false,
        status: 0,
        detail: "OPENROUTER_API_KEY is not set on this deployment.",
        fingerprint: "missing",
      });
    } else {
      const res = await fetch("https://openrouter.ai/api/v1/key", {
        headers: { Authorization: "Bearer " + orKey },
      }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as
        | { data?: { usage?: number; limit?: number | null; is_free_tier?: boolean } }
        | { error?: { message?: string } }
        | null;
      const data = (body as { data?: { usage?: number; limit?: number | null; is_free_tier?: boolean } })?.data;
      orOk = Boolean(res?.ok && data);
      results.push({
        provider: "OpenRouter",
        configured: true,
        ok: orOk,
        status: res?.status ?? 0,
        detail: orOk
          ? `Key accepted · usage $${(data?.usage ?? 0).toFixed(4)} · ${data?.is_free_tier ? "free tier" : "paid"}${data?.limit ? ` · limit $${data.limit}` : ""}`
          : ((body as { error?: { message?: string } })?.error?.message ??
            "Key endpoint did not accept this key."),
        fingerprint: keyFingerprint(orKey),
      });
    }

    // --- A real completion against the requested model ----------------------
    const model = args.model?.trim();
    if (model && orKey) {
      if (model.startsWith("nim/")) {
        const nvKey = normalizeKey(process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY);
        if (!nvKey) {
          results.push({
            provider: `Model · ${model}`,
            configured: false,
            ok: false,
            status: 0,
            detail: "NVIDIA_API_KEY is not set, so NIM models cannot run.",
            fingerprint: "missing",
          });
        } else {
          const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + nvKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: model.replace(/^nim\//, ""),
              messages: [{ role: "user", content: "Reply with the word OK." }],
              max_tokens: 16,
            }),
          }).catch(() => null);
          const body = (await res?.json().catch(() => null)) as
            | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
            | null;
          const text = body?.choices?.[0]?.message?.content;
          results.push({
            provider: `Model · ${model}`,
            configured: true,
            ok: Boolean(res?.ok && text),
            status: res?.status ?? 0,
            detail: text
              ? `Replied: "${text.trim().slice(0, 40)}"`
              : (body?.error?.message ?? "No text returned."),
            fingerprint: "nvidia",
          });
        }
      } else {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + orKey,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://novanexus.ai",
            "X-Title": "NovaNexus V2.27",
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: "Reply with the word OK." }],
            max_tokens: 32,
          }),
        }).catch(() => null);
        const body = (await res?.json().catch(() => null)) as
          | {
              choices?: { message?: { content?: string }; finish_reason?: string }[];
              error?: { message?: string };
            }
          | null;
        const text = body?.choices?.[0]?.message?.content;
        results.push({
          provider: `Model · ${model}`,
          configured: true,
          ok: Boolean(res?.ok && text),
          status: res?.status ?? 0,
          detail: text
            ? `Replied: "${text.trim().slice(0, 40)}"`
            : (body?.error?.message ??
              "No text returned (the model may have used its budget on reasoning)."),
          fingerprint: "openrouter",
        });
      }
    }

    // --- Requesty -----------------------------------------------------------
    const rqKey = normalizeKey(process.env.REQUESTY_API_KEY);
    if (rqKey) {
      const res = await fetch("https://router.requesty.ai/v1/models", {
        headers: { Authorization: "Bearer " + rqKey },
      }).catch(() => null);
      results.push({
        provider: "Requesty (fallback)",
        configured: true,
        ok: Boolean(res?.ok),
        status: res?.status ?? 0,
        detail: res?.ok
          ? "Gateway reachable. It is only used when OpenRouter fails."
          : "Gateway did not accept this key.",
        fingerprint: keyFingerprint(rqKey),
      });
    }

    return { checkedAt: Date.now(), results };
  },
});
