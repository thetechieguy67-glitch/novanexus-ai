import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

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
    <div className="border-b border-white/10 bg-gradient-to-b from-white/[0.03] to-transparent px-4 py-7 sm:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-400/80">
            {eyebrow}
          </p>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {Icon && (
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-900/40">
                <Icon className="size-5" />
              </span>
            )}
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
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
    <section
      className={cn(
        "rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm sm:p-5",
        className,
      )}
    >
      {(title || actions) && (
        <div className="mb-3 flex items-center gap-2">
          {title && <h2 className="text-sm font-semibold tracking-tight">{title}</h2>}
          {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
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
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary"
          ? "bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-900/40 hover:shadow-indigo-700/50"
          : "border border-white/10 bg-white/[0.04] text-foreground hover:border-indigo-400/40",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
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
        <span className="text-xs font-medium text-foreground/90">{label}</span>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20";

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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
      <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/10 text-indigo-300">
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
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
    default: "border-indigo-400/30 bg-indigo-500/10 text-indigo-200",
    live: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
    warn: "border-amber-400/30 bg-amber-500/10 text-amber-200",
    muted: "border-white/10 bg-white/5 text-muted-foreground",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200">
      {message}
    </div>
  );
}
