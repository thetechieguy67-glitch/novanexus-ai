import { NovaMark } from "@/components/NovaLogo";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { NAV } from "@/lib/nav";
import { useNovaTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

/**
 * The NovaNexus OS shell: a quiet collapsible rail, command palette (⌘K),
 * keyboard jumps (⌘1…⌘9) and a mobile drawer. Every module renders inside
 * <AppShell> so navigation, search, theme and identity behave identically.
 */
const RAIL_KEY = "nova-rail-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { theme, toggle } = useNovaTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<boolean>(
    () => typeof window !== "undefined" && window.localStorage.getItem(RAIL_KEY) === "1",
  );

  const setRail = useCallback((next: boolean) => {
    setCollapsed(next);
    window.localStorage.setItem(RAIL_KEY, next ? "1" : "0");
  }, []);

  const active = useMemo(() => {
    const match = NAV.filter(
      (n) => location.pathname === n.to || location.pathname.startsWith(n.to + "/"),
    );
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

  const rail = (compact: boolean, id = "desktop") => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 px-3",
          compact ? "h-16 justify-center" : "h-16 pr-12",
        )}
      >
        <Link
          to="/"
          title="NovaNexus home"
          className={cn("flex items-center gap-2.5", compact && "justify-center")}
        >
          <NovaMark size={compact ? 30 : 32} />
          {!compact && (
            <span className="leading-tight">
              <span className="block text-[0.9rem] font-semibold tracking-[-0.015em]">
                Nova<span className="font-normal text-muted-foreground">Nexus</span>
              </span>
              <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-[0.22em] text-muted-foreground/80">
                V2.27
              </span>
            </span>
          )}
        </Link>
        {!compact && (
          <button
            onClick={() => setRail(true)}
            className="ml-auto hidden rounded-lg p-1.5 text-muted-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-foreground md:block"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      <div className={cn("pb-2", compact ? "px-2" : "px-3")}>
        <button
          onClick={() => setPaletteOpen(true)}
          className={cn(
            "nv-row flex items-center gap-2 rounded-xl text-xs text-muted-foreground transition-colors",
            compact ? "justify-center px-0 py-2.5" : "px-3 py-2",
          )}
          title="Search the workspace (⌘K)"
        >
          <Search className="size-3.5 shrink-0" />
          {!compact && (
            <>
              <span className="flex-1 text-left">Search…</span>
              <kbd className="rounded-md border border-border/70 bg-background/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground/80">
                ⌘K
              </kbd>
            </>
          )}
        </button>
      </div>

      <nav className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {(["core", "create", "system"] as const).map((group) => (
          <div key={group} className="mb-3">
            {!compact && (
              <p className="px-2.5 pb-1 pt-2 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
                {group === "core" ? "Core" : group === "create" ? "Create & analyse" : "System"}
              </p>
            )}
            {compact && <div className="nv-hair mx-auto mb-2 h-px w-6" />}
            {NAV.filter((n) => n.group === group).map((item) => {
              const isActive = active?.to === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={compact ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "group relative mb-0.5 flex items-center gap-2.5 rounded-xl text-[0.84rem] transition-colors",
                    compact ? "justify-center px-0 py-2.5" : "px-2.5 py-2",
                    isActive
                      ? "bg-card font-medium text-foreground shadow-bubble"
                      : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={"rail-active-" + id}
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className={cn(
                        "absolute w-[2.5px] rounded-full bg-gradient-to-b from-[var(--brand-blue)] to-[var(--brand-violet)]",
                        compact ? "inset-y-2 left-0" : "inset-y-1.5 left-0",
                      )}
                    />
                  )}
                  <item.icon
                    className={cn(
                      "size-[15px] shrink-0 transition-colors",
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground/75 group-hover:text-foreground/80",
                    )}
                    strokeWidth={1.9}
                  />
                  {!compact && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.key && (
                        <span className="font-mono text-[10px] text-muted-foreground/40">
                          {item.key}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={cn("mt-auto border-t border-sidebar-border/70 p-2", !compact && "px-3")}>
        {!compact ? (
          <div className="mb-1 flex items-center gap-2.5 rounded-xl px-1 py-1.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
              {(user?.name ?? user?.email ?? "N").slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">{user?.name ?? "You"}</span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {user?.email ?? "signed in"}
              </span>
            </span>
          </div>
        ) : (
          <div className="mb-1.5 flex justify-center">
            <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
              {(user?.name ?? user?.email ?? "N").slice(0, 1).toUpperCase()}
            </span>
          </div>
        )}

        <div className={cn("flex items-center gap-1", compact && "flex-col")}>
          <button
            onClick={toggle}
            title={theme === "dark" ? "Light theme" : "Dark theme"}
            className={cn(
              "flex items-center gap-2 rounded-lg text-[11px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
              compact ? "justify-center p-2" : "px-2 py-1.5",
            )}
          >
            {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            {!compact && (theme === "dark" ? "Light" : "Dark")}
          </button>
          <button
            onClick={() => void signOut().then(() => navigate("/"))}
            title="Sign out"
            className={cn(
              "flex items-center gap-2 rounded-lg text-[11px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
              compact ? "justify-center p-2" : "px-2 py-1.5",
              !compact && "ml-auto",
            )}
          >
            <LogOut className="size-3.5" />
            {!compact && "Sign out"}
          </button>
          {!compact && (
            <button
              onClick={() => setRail(true)}
              title="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground md:block"
            >
              <PanelLeftClose className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="bg-aurora absolute inset-0" />
      </div>

      <div className="flex min-h-dvh">
        {/* Desktop rail */}
        <aside
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 border-r border-sidebar-border/80 bg-sidebar/80 backdrop-blur-xl transition-[width] duration-300 ease-out md:block",
            collapsed ? "w-[68px]" : "w-[252px]",
          )}
        >
          {rail(collapsed)}
        </aside>

        {/* Mobile drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-sm md:hidden"
              onClick={() => setMobileOpen(false)}
            >
              <motion.aside
                initial={{ x: -288 }}
                animate={{ x: 0 }}
                exit={{ x: -288 }}
                transition={{ type: "spring", damping: 30, stiffness: 280 }}
                className="relative h-full w-[280px] border-r border-sidebar-border bg-sidebar shadow-pop"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setMobileOpen(false)}
                  className="absolute right-3 top-5 z-10 rounded-lg p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                  aria-label="Close menu"
                >
                  <X className="size-4" />
                </button>
                {rail(false, "mobile")}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/70 bg-background/80 px-3 backdrop-blur-xl sm:px-5">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-4" />
            </button>
            <button
              onClick={() => setRail(!collapsed)}
              className="hidden rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground md:block"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-[0.82rem]">
              <span className="hidden text-muted-foreground sm:inline">NovaNexus</span>
              <ChevronRight className="hidden size-3.5 text-muted-foreground/40 sm:inline" />
              <span className="truncate font-medium">{active?.label ?? "Workspace"}</span>
            </div>

            <button
              onClick={toggle}
              className="ml-auto rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
            >
              <Search className="size-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden font-mono text-[10px] text-muted-foreground/60 sm:inline">
                ⌘K
              </kbd>
            </button>
          </header>

          <main className="min-w-0 flex-1">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 0.85, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>

      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/25 px-4 pt-[12vh] backdrop-blur-md"
            onClick={() => setPaletteOpen(false)}
          >
            <motion.div
              initial={{ y: -10, scale: 0.985 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: -6, scale: 0.985 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-popover shadow-pop"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 border-b border-border px-4">
                <Search className="size-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) go(results[0].to);
                  }}
                  placeholder="Search modules, chats, research, files…"
                  className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-muted-foreground/70"
                />
                <kbd className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  esc
                </kbd>
              </div>
              <div className="scrollbar-thin max-h-80 overflow-y-auto p-2">
                {results.length === 0 && hits === undefined && (
                  <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                    No module matches “{query}”.
                  </p>
                )}
                {results.length > 0 && (
                  <p className="px-2.5 pb-1 pt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
                    Modules
                  </p>
                )}
                {results.map((item) => (
                  <button
                    key={item.to}
                    onClick={() => go(item.to)}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent"
                  >
                    <span className="flex size-7 items-center justify-center rounded-lg border border-border/70 bg-card text-muted-foreground">
                      <item.icon className="size-3.5" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.84rem]">{item.label}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {item.short}
                      </span>
                    </span>
                    {item.key && (
                      <span className="font-mono text-[10px] text-muted-foreground/50">
                        ⌘{item.key}
                      </span>
                    )}
                  </button>
                ))}
                {hits && hits.length > 0 && (
                  <>
                    <p className="px-2.5 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
                      In your workspace
                    </p>
                    {hits.map((h) => (
                      <button
                        key={h.kind + h.id}
                        onClick={() => go(h.href)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent"
                      >
                        <span className="rounded-md border border-border/70 bg-card px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                          {h.kind}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.84rem]">{h.title}</span>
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
