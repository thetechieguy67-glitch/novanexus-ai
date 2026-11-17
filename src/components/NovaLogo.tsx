import { cn } from "@/lib/utils";

/**
 * NovaNexus star-N mark.
 *
 * An angular "N" monogram inside a soft aurora tile, with a four-point star at
 * the shoulder. Deliberately not a radial starburst — the N is the identity and
 * the star is the accent, so the logo reads as a letterform at small sizes.
 */
export function NovaMark({
  size = 36,
  className,
  glow = false,
}: {
  size?: number;
  className?: string;
  glow?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[30%]",
        className,
      )}
      style={{
        width: size,
        height: size,
        background:
          "linear-gradient(145deg, var(--brand-blue) 0%, color-mix(in oklab, var(--brand-blue) 55%, var(--brand-violet)) 52%, var(--brand-violet) 100%)",
        boxShadow: glow
          ? "0 0 0 1px color-mix(in oklab, var(--brand-violet) 30%, transparent), 0 10px 26px -10px color-mix(in oklab, var(--brand-violet) 70%, transparent)"
          : "0 1px 2px oklch(0.2 0.02 60 / 0.18), inset 0 1px 0 oklch(1 0 0 / 0.22)",
      }}
    >
      {/* soft inner sheen */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 20% 0%, oklch(1 0 0 / 0.35), transparent 60%)",
        }}
      />
      <svg
        viewBox="0 0 24 24"
        width={size * 0.66}
        height={size * 0.66}
        fill="none"
        aria-hidden
        className="relative"
      >
        <path
          d="M6.6 17.4V6.6l10.8 10.8V6.6"
          stroke="white"
          strokeWidth="2.05"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.1 1.7l.62 1.78 1.78.62-1.78.62L18.1 6.5l-.62-1.78-1.78-.62 1.78-.62z"
          fill="white"
          fillOpacity="0.96"
        />
      </svg>
    </span>
  );
}

/** Mark + wordmark, used in headers and the sidebar. */
export function NovaWordmark({
  size = 34,
  subtitle = "AI OS",
  className,
}: {
  size?: number;
  subtitle?: string;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <NovaMark size={size} />
      <span className="min-w-0 leading-tight">
        <span className="block text-[0.95rem] font-semibold tracking-[-0.015em]">
          Nova<span className="font-normal text-muted-foreground">Nexus</span>
        </span>
        {subtitle && (
          <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-[0.22em] text-muted-foreground/80">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
