import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, ChevronsUpDown, Search, Sparkles } from "lucide-react";
import {
  MODEL_CATALOG,
  CAPABILITY_META,
  DEFAULT_MODEL_SLUG,
  FREE_MODEL_COUNT,
  getModelBySlug,
  type NovaModel,
} from "@/lib/models";
import { cn } from "@/lib/utils";

function ModelRow({
  model,
  selected,
  onSelect,
}: {
  model: NovaModel;
  selected: boolean;
  onSelect: () => void;
}) {
  const meta = CAPABILITY_META[model.capabilities[0]];
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-accent",
        selected && "bg-accent",
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background text-xs font-semibold",
          selected ? "border-primary/40 text-primary" : "border-border text-muted-foreground",
        )}
      >
        {model.vendor.slice(0, 2).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{model.name}</span>
          {model.featured && (
            <Sparkles className="size-3 shrink-0 text-primary" aria-label="Featured" />
          )}
          {model.free && (
            <Badge
              variant="secondary"
              className="h-4 shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400"
            >
              Free
            </Badge>
          )}
          <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
            {model.contextK ? `${model.contextK >= 1000 ? `${(model.contextK / 1000).toFixed(1)}M` : `${model.contextK}K`}` : ""}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">{model.task}</p>
        <div className="mt-1 flex flex-nowrap gap-1 overflow-hidden">
          {model.capabilities.slice(0, 3).map((c) => (
            <Badge
              key={c}
              variant="secondary"
              className="h-4 shrink-0 px-1.5 text-[9px] font-medium uppercase tracking-wide"
            >
              {CAPABILITY_META[c].label}
            </Badge>
          ))}
        </div>
      </div>
      {selected && <Check className="mt-1 size-4 shrink-0 text-primary" />}
    </button>
  );
}

export function ModelPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (slug: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);

  const current = getModelBySlug(value) ?? getModelBySlug(DEFAULT_MODEL_SLUG) ?? MODEL_CATALOG[0];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (q
      ? MODEL_CATALOG.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.vendor.toLowerCase().includes(q) ||
            m.task.toLowerCase().includes(q) ||
            m.capabilities.some((c) => CAPABILITY_META[c].label.toLowerCase().includes(q)),
        )
      : MODEL_CATALOG
    ).filter((m) => (freeOnly ? m.free : true));
    return list.slice(0, 60);
  }, [query, freeOnly]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 rounded-full px-2 text-[0.79rem] font-medium text-muted-foreground shadow-none hover:bg-accent hover:text-foreground"
        >
          <span className="size-1.5 rounded-full bg-gradient-to-br from-[var(--brand-blue)] to-[var(--brand-violet)]" />
          <span className="max-w-28 truncate sm:max-w-40">{current.name}</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            · {CAPABILITY_META[current.capabilities[0]].label}
          </span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(24rem,calc(100vw-1.5rem))] p-0 shadow-pop">
        <div className="border-b p-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${MODEL_CATALOG.length} models, vendors & tasks…`}
              className="pl-9 text-base sm:text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setFreeOnly((v) => !v)}
            aria-pressed={freeOnly}
            className={cn(
              "mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              freeOnly
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                freeOnly ? "bg-emerald-500" : "bg-muted-foreground/50",
              )}
            />
            Free only · {FREE_MODEL_COUNT}
          </button>
        </div>
        <ScrollArea className="h-96">
          <div className="p-2">
            <div className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {query
                ? `${results.length} results`
                : freeOnly
                  ? "Free models · no credits needed"
                  : "All models"}
            </div>
            {results.map((m) => (
              <ModelRow
                key={m.slug}
                model={m}
                selected={m.slug === value}
                onSelect={() => {
                  onChange(m.slug);
                  setOpen(false);
                  setQuery("");
                }}
              />
            ))}
            {results.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                No models match “{query}”.
              </p>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
