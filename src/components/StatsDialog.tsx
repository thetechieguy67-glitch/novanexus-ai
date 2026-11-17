import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getModelBySlug } from "@/lib/models";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import {
  BarChart3,
  FileText,
  MessageSquare,
  MessagesSquare,
  Pin,
  Sparkles,
  Zap,
} from "lucide-react";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function StatsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const stats = useQuery(api.insights.stats, open ? {} : "skip");

  const tiles = stats
    ? [
        { icon: MessageSquare, label: "Chats", value: stats.conversations },
        { icon: MessagesSquare, label: "Messages", value: stats.messages },
        { icon: Zap, label: "AI replies", value: Math.max(0, stats.messages - stats.userMessages) },
        { icon: FileText, label: "Files", value: stats.files },
        { icon: Pin, label: "Pinned", value: stats.pinned },
        { icon: BarChart3, label: "Stored", value: formatBytes(stats.bytesStored) },
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" />
            Workspace insights
          </DialogTitle>
          <DialogDescription>Everything you've created in NovaNexus.</DialogDescription>
        </DialogHeader>

        {!stats ? (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            <Sparkles className="mr-2 size-4 animate-pulse" /> Loading…
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {tiles.map((t) => (
                <div
                  key={t.label}
                  className="rounded-xl border bg-card p-3 text-center shadow-bubble"
                >
                  <t.icon className="mx-auto size-4 text-primary" />
                  <p className="mt-1.5 text-lg font-bold leading-none">{t.value}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{t.label}</p>
                </div>
              ))}
            </div>

            {stats.topModels.length > 0 && (
              <div className="pt-1">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Most-used models
                </p>
                <div className="space-y-2">
                  {stats.topModels.map((m, i) => {
                    const name = getModelBySlug(m.model)?.name ?? m.model;
                    const pct = Math.round((m.uses / stats.topModels[0].uses) * 100);
                    return (
                      <div key={m.model} className="flex items-center gap-2">
                        <Badge variant="secondary" className="w-5 justify-center px-0 text-[10px]">
                          {i + 1}
                        </Badge>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-xs font-medium">{name}</span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {m.uses} replies
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[var(--brand-blue)] to-[var(--brand-violet)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
