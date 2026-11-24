import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

/**
 * Live seconds for any button that is waiting on a model. A spinner alone looks
 * broken after ten seconds; a counter proves the app is still working.
 */
function useElapsedSeconds(active: boolean) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!active) {
      setSecs(0);
      return;
    }
    const started = Date.now();
    const id = setInterval(
      () => setSecs(Math.max(1, Math.round((Date.now() - started) / 1000))),
      1000,
    );
    return () => clearInterval(id);
  }, [active]);
  return secs;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon?: typeof Loader2;
  actions?: React.ReactNode;
}) {
  return (
    <div className="border-b border-border/70 bg-gradient-to-b from-card/40 to-transparent px-4 py-8 sm:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">
            <span className="brand-rule h-px w-6" />
            {eyebrow}
          </p>
          <h1 className="flex items-center gap-2.5 text-[1.6rem] font-semibold leading-tight tracking-[-0.02em] sm:text-[1.9rem]">
            {Icon && (
              <span className="brand-chip flex size-9 items-center justify-center rounded-xl border border-border/60 text-primary">
                <Icon className="size-[18px]" strokeWidth={1.9} />
              </span>
            )}
            {title}
          </h1>
          <p className="mt-2.5 max-w-2xl text-[0.84rem] leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Panel({
  children,
  className,
  title,
  hint,
  actions,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  hint?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section className={cn("nv-panel rounded-2xl p-4 sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-center gap-2">
          {title && (
            <h2 className="text-[0.84rem] font-semibold tracking-[-0.01em]">{title}</h2>
          )}
          {hint && <span className="text-[11px] text-muted-foreground/80">{hint}</span>}
          {actions && <div className="ml-auto flex items-center gap-1.5">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function NeonButton({
  children,
  onClick,
  disabled,
  loading,
  type = "button",
  variant = "primary",
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  type?: "button" | "submit";
  variant?: "primary" | "ghost";
  className?: string;
}) {
  const secs = useElapsedSeconds(!!loading);
  return (
    <motion.button
      whileTap={{ scale: 0.985 }}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-[0.82rem] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary"
          ? "bg-gradient-to-r from-[var(--brand-blue)] to-[var(--brand-violet)] text-white shadow-float hover:brightness-[1.06]"
          : "nv-row text-foreground hover:border-border",
        className,
      )}
    >
      {loading && <Loader2 className="size-3.5 animate-spin" />}
      {children}
      {loading && secs >= 3 && (
        <span className="font-mono text-[10px] tabular-nums opacity-75">
          {secs}s
        </span>
      )}
    </motion.button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-baseline gap-2">
        <span className="text-[11.5px] font-medium text-foreground/85">{label}</span>
        {hint && <span className="text-[11px] text-muted-foreground/80">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "nv-field w-full rounded-xl px-3 py-2 text-[0.84rem] text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/45 focus:ring-2 focus:ring-primary/10";

export function Empty({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof Loader2;
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <span className="brand-chip mb-3 flex size-11 items-center justify-center rounded-2xl border border-border/60 text-primary">
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <p className="font-display text-[0.98rem]">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

export function Badge({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "default" | "live" | "warn" | "muted";
}) {
  const tones = {
    default: "border-primary/25 bg-primary/8 text-primary",
    live: "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warn: "border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    muted: "border-border bg-secondary text-muted-foreground",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.08em]",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-destructive/25 bg-destructive/8 px-3 py-2 text-xs leading-relaxed text-destructive">
      {message}
    </div>
  );
}
