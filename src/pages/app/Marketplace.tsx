import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AGENTS } from "@/lib/agents";
import { FREE_MODEL_COUNT, MODEL_COUNT, VENDOR_COUNT } from "@/lib/models";
import { useMutation, useQuery } from "convex/react";
import { Download, Share2, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, inputClass, NeonButton, PageHeader, Panel } from "./kit";

export default function Marketplace() {
  const shared = useQuery(api.library.listShared);
  const mine = useQuery(api.library.listAssistants);
  const publish = useMutation(api.library.publishAssistant);
  const install = useMutation(api.library.installShared);

  const [category, setCategory] = useState("general");
  const [publishId, setPublishId] = useState<string>("");

  async function doPublish() {
    if (!publishId) {
      toast.error("Pick one of your assistants to publish.");
      return;
    }
    try {
      await publish({ id: publishId as Id<"assistants">, category });
      toast.success("Published to the marketplace");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not publish");
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Marketplace"
        title="Agents, assistants & models"
        subtitle="The 12 built-in specialists run on the Agent Swarm. Below, share your own assistants with other NovaNexus users and install theirs — one click, no plugins, no third-party code."
        icon={Store}
        actions={<Badge tone="live">{MODEL_COUNT} models · {VENDOR_COUNT} vendors</Badge>}
      />

      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-8">
        <Panel title="Built-in agents" hint="12 specialists · run them in Agent Swarm">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-3 transition-colors hover:border-indigo-400/30"
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">{a.emoji}</span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{a.name}</p>
                    <p className="text-[10px] text-muted-foreground">{a.role}</p>
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{a.blurb}</p>
                <p className="mt-1.5 truncate font-mono text-[10px] text-indigo-300/80">{a.modelSlug}</p>
              </div>
            ))}
          </div>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <Panel title="Publish your assistant">
            <div className="space-y-2">
              <select value={publishId} onChange={(e) => setPublishId(e.target.value)} className={inputClass}>
                <option value="">Select an assistant…</option>
                {mine?.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.emoji} {a.name}
                  </option>
                ))}
              </select>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {["general", "writing", "coding", "study", "business", "design", "research"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <NeonButton onClick={() => void doPublish()} className="w-full">
                <Share2 className="size-3.5" /> Publish
              </NeonButton>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Publishing copies the persona prompt and model into the shared catalog. Your email is never shown — only
                the display name on your account.
              </p>
            </div>
          </Panel>

          <Panel title="Community assistants" hint={shared?.length ? `${shared.length} published` : "empty"}>
            {shared === undefined && <p className="text-xs text-muted-foreground">Loading…</p>}
            {shared?.length === 0 && (
              <Empty
                icon={Store}
                title="Nothing published yet"
                body="Publish one of your assistants to seed the catalog. Anyone signed in can install it into their own assistants."
              />
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {shared?.map((s) => (
                <div key={s._id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{s.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{s.name}</p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {s.authorName} · {s.category} · {s.installs} installs
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {s.systemPrompt}
                  </p>
                  <NeonButton
                    variant="ghost"
                    className="mt-2 w-full"
                    onClick={() =>
                      void install({ id: s._id })
                        .then(() => toast.success(`${s.name} installed in Assistants`))
                        .catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : "Install failed"),
                        )
                    }
                  >
                    <Download className="size-3.5" /> Install
                  </NeonButton>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <Panel title="Model marketplace" hint="live catalog">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "models", value: MODEL_COUNT },
              { label: "free models", value: FREE_MODEL_COUNT },
              { label: "vendors", value: VENDOR_COUNT },
              { label: "agents", value: AGENTS.length },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <p className="text-lg font-semibold">{s.value}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            The catalog is the live provider list — every slug is callable through your own keys. There is no paid
            listing tier and no third-party plugin runtime, so nothing here can execute code you did not generate.
          </p>
        </Panel>
      </div>
    </AppShell>
  );
}
