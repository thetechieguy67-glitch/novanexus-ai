import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { NAV } from "@/lib/nav";
import { useQuery } from "convex/react";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight,
  Command as CommandIcon,
  LogOut,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

/**
 * The NovaNexus OS shell: persistent rail, command palette (⌘K), keyboard
 * shortcuts (⌘1…⌘9) and a responsive mobile drawer. Every module renders
 * inside <AppShell> so navigation, search and identity behave identically.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");

  const active = useMemo(() => {
    const match = NAV.filter((n) => location.pathname === n.to || location.pathname.startsWith(n.to + "/"));
    return match.sort((a, b) => b.to.length - a.to.length)[0];
  }, [location.pathname]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV;
    return NAV.filter(
      (n) => n.label.toLowerCase().includes(q) || n.short.toLowerCase().includes(q),
    );
  }, [query]);

  // Nexus Universal Search — real records from the account, not just nav.
  const hits = useQuery(
    api.library.universalSearch,
    paletteOpen && query.trim().length >= 2 ? { q: query.trim() } : "skip",
  );

  const go = useCallback(
    (to: string) => {
      setPaletteOpen(false);
      setQuery("");
      setMobileOpen(false);
      navigate(to);
    },
    [navigate],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (meta && /^[1-9]$/.test(e.key)) {
        const item = NAV.find((n) => n.key === e.key);
        if (item) {
          e.preventDefault();
          go(item.to);
        }
      }
      if (e.key === "Escape") setPaletteOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const rail = (
    <div className="flex h-full flex-col gap-1 overflow-y-auto px-3 pb-4">
      <Link to="/" className="group flex items-center gap-2.5 px-2 py-4">
        <span className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-indigo-500 to-fuchsia-500 shadow-[0_0_24px_-4px] shadow-indigo-500/60">
          <Sparkles className="size-5 text-white" />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight">NovaNexus</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            AI OS
          </span>
        </span>
      </Link>

      <button
        onClick={() => setPaletteOpen(true)}
        className="mb-2 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-indigo-400/40 hover:text-foreground"
      >
        <Search className="size-3.5" />
        <span className="flex-1 text-left">Jump to…</span>
        <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>

      {(["core", "create", "system"] as const).map((group) => (
        <div key={group} className="mb-2">
          <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
            {group === "core" ? "Core" : group === "create" ? "Create & analyse" : "System"}
          </p>
          {NAV.filter((n) => n.group === group).map((item) => {
            const isActive = active?.to === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group relative mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-all",
                  isActive
                    ? "bg-gradient-to-r from-indigo-500/20 to-fuchsia-500/10 text-foreground"
                    : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="rail-active"
                    className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-gradient-to-b from-sky-400 to-fuchsia-500"
                  />
                )}
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-md bg-gradient-to-br text-white/90 opacity-80 transition-opacity",
                    item.accent,
                    isActive ? "opacity-100" : "opacity-60 group-hover:opacity-90",
                  )}
                >
                  <item.icon className="size-3.5" />
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {item.key && (
                  <span className="font-mono text-[10px] text-muted-foreground/50">
                    ⌘{item.key}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}

      <div className="mt-auto space-y-1 border-t border-white/10 pt-3">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-fuchsia-500 text-[11px] font-semibold text-white">
            {(user?.name ?? user?.email ?? "N").slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{user?.name ?? "You"}</span>
            <span className="block truncate text-[10px] text-muted-foreground">
              {user?.email ?? "signed in"}
            </span>
          </span>
        </div>
        <button
          onClick={() => void signOut().then(() => navigate("/"))}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="dark min-h-dvh bg-[#07070c] text-foreground">
      {/* ambient neon field */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 top-[-10%] size-[34rem] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute right-[-15%] top-1/3 size-[30rem] rounded-full bg-fuchsia-600/15 blur-[140px]" />
        <div className="absolute bottom-[-20%] left-1/3 size-[28rem] rounded-full bg-sky-500/10 blur-[150px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
      </div>

      <div className="flex min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 border-r border-white/10 bg-black/30 backdrop-blur-xl md:block">
          {rail}
        </aside>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
              onClick={() => setMobileOpen(false)}
            >
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: "spring", damping: 26, stiffness: 260 }}
                className="h-full w-[272px] border-r border-white/10 bg-[#0a0a12]"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setMobileOpen(false)}
                  className="absolute right-3 top-4 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
                  aria-label="Close menu"
                >
                  <X className="size-4" />
                </button>
                {rail}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-white/10 bg-[#07070c]/80 px-3 backdrop-blur-xl sm:px-5">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-white/5 hover:text-foreground md:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-4" />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-muted-foreground sm:inline">NovaNexus</span>
              <ChevronRight className="hidden size-3.5 text-muted-foreground/50 sm:inline" />
              <span className="truncate font-medium">{active?.label ?? "Workspace"}</span>
            </div>
            <button
              onClick={() => setPaletteOpen(true)}
              className="ml-auto flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-indigo-400/40 hover:text-foreground"
            >
              <CommandIcon className="size-3.5" />
              <span className="hidden sm:inline">Command</span>
            </button>
          </header>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
            onClick={() => setPaletteOpen(false)}
          >
            <motion.div
              initial={{ y: -12, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: -8, scale: 0.98 }}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c16] shadow-2xl shadow-indigo-950/50"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 border-b border-white/10 px-4">
                <Search className="size-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) go(results[0].to);
                  }}
                  placeholder="Search modules…"
                  className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-muted-foreground"
                />
                <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  esc
                </kbd>
              </div>
              <div className="max-h-80 overflow-y-auto p-2">
                {results.length === 0 && (
                  <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                    No module matches “{query}”.
                  </p>
                )}
                {results.map((item) => (
                  <button
                    key={item.to}
                    onClick={() => go(item.to)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                  >
                    <span
                      className={cn(
                        "flex size-7 items-center justify-center rounded-md bg-gradient-to-br text-white",
                        item.accent,
                      )}
                    >
                      <item.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">{item.label}</span>
                      <span className="block text-[11px] text-muted-foreground">{item.short}</span>
                    </span>
                    {item.key && (
                      <span className="font-mono text-[10px] text-muted-foreground/60">⌘{item.key}</span>
                    )}
                  </button>
                ))}
                {hits && hits.length > 0 && (
                  <>
                    <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/60">
                      In your workspace
                    </p>
                    {hits.map((h) => (
                      <button
                        key={h.kind + h.id}
                        onClick={() => go(h.href)}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/[0.06]"
                      >
                        <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                          {h.kind}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{h.title}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {h.sub}
                          </span>
                        </span>
                      </button>
                    ))}
                  </>
                )}
                {hits && hits.length === 0 && query.trim().length >= 2 && results.length === 0 && (
                  <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                    Nothing matches “{query}” in modules or your workspace.
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
