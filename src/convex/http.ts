import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { normalizeKey } from "./keyUtil";

const http = httpRouter();

auth.addHttpRoutes(http);

/**
 * Public readiness probe. It answers one question: can this deployment reach
 * OpenRouter with the key it holds? It reveals no key material — only HTTP
 * status codes and short provider messages.
 */
http.route({
  path: "/health/providers",
  method: "GET",
  handler: httpAction(async () => {
    const key = normalizeKey(process.env.OPENROUTER_API_KEY);
    const started = Date.now();
    if (!key) {
      return Response.json(
        { openrouter: { ok: false, status: 0, detail: "no key configured" }, ms: 0 },
        { status: 200 },
      );
    }
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: "Bearer " + key },
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as
      | { data?: { label?: string } }
      | { error?: { message?: string } }
      | null;

    // The key endpoint can accept a key that generation still rejects, so the
    // probe also runs one two-token completion through the same path chat uses.
    const genRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://novanexus.ai",
        "X-Title": "NovaNexus V2.27",
      },
      body: JSON.stringify({
        model: "deepseek/deepseek-v4.1-flash",
        messages: [{ role: "user", content: "Hi" }],
        max_tokens: 2,
      }),
    }).catch(() => null);
    const genBody = (await genRes?.json().catch(() => null)) as
      | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
      | null;

    return Response.json(
      {
        openrouter: {
          ok: Boolean(res?.ok),
          status: res?.status ?? 0,
          detail:
            (body as { error?: { message?: string } })?.error?.message ??
            ((body as { data?: { label?: string } })?.data?.label
              ? "key accepted"
              : "no detail"),
        },
        generation: {
          ok: Boolean(genRes?.ok),
          status: genRes?.status ?? 0,
          detail:
            genBody?.error?.message ??
            (genBody?.choices ? "completed" : "no detail"),
        },
        ms: Date.now() - started,
      },
      { status: 200 },
    );
  }),
});

export default http;
