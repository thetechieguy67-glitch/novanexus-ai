import { motion } from "framer-motion";
import { NovaMark } from "@/components/NovaLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { useNovaTheme } from "@/lib/theme";
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  Boxes,
  Brain,
  Clapperboard,
  Code2,
  FileText,
  Globe,
  Image as ImageIcon,
  Mic,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  Type,
  Wand2,
} from "lucide-react";
import { Link } from "react-router";
import { FREE_MODEL_COUNT, MODEL_CATALOG, MODEL_COUNT } from "@/lib/models";

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5, ease: "easeOut" as const },
};

const CAPABILITIES = [
  { icon: Type, name: "Chat", desc: `${MODEL_COUNT} models with vision, code, files and reasoning.` },
  { icon: Search, name: "Deep Research", desc: "Agentic planner, live sources, cited reports." },
  { icon: Wand2, name: "Studio", desc: "Images, designs, decks and full websites." },
  { icon: BarChart3, name: "Data Lab", desc: "CSV in, charts and grounded analysis out." },
  { icon: FileText, name: "Documents", desc: "PDF extraction and citation-backed Q&A." },
  { icon: Mic, name: "Voice", desc: "Talk and listen, plus real translation." },
  { icon: Boxes, name: "Assistants", desc: "Custom personas saved to your account." },
  { icon: Brain, name: "Memory", desc: "Durable context injected into every module." },
  { icon: Globe, name: "Websites", desc: "Self-contained HTML you download and own." },
  { icon: ShieldCheck, name: "Honest limits", desc: "An availability page that says what is not built." },
  { icon: Settings2, name: "Personal AI", desc: "Custom instructions, style, prompts, export and erase." },
];

const WORKFLOW = [
  { step: "01", title: "Sign in with Google", desc: "Your account keeps every conversation and file safe and separate." },
  { step: "02", title: "Pick a model & task", desc: `Choose from ${MODEL_COUNT} live OpenRouter models — ${FREE_MODEL_COUNT} of them free — each tagged with the job it does best.` },
  { step: "03", title: "Create & keep", desc: "Chat, generate media, build sites — everything lands in your workspace." },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { theme, toggle } = useNovaTheme();
  const primaryHref = isAuthenticated ? "/app" : "/auth?returnTo=%2Fapp";
  const featured = MODEL_CATALOG.filter((m) => m.featured);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <NovaMark size={32} />
          <span className="text-[1.02rem] font-semibold tracking-[-0.015em]">
            Nova<span className="font-normal text-muted-foreground">Nexus</span>
          </span>
          <Badge
            variant="secondary"
            className="rounded-full border border-border/70 text-[9.5px] font-medium tracking-[0.12em] text-muted-foreground"
          >
            V2.27
          </Badge>
          <nav className="ml-auto flex items-center gap-1.5">
            <button
              onClick={toggle}
              className="mr-1 flex size-9 items-center justify-center rounded-full border border-border/70 bg-card text-muted-foreground transition-colors hover:text-foreground"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Light theme" : "Dark theme"}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Button variant="ghost" asChild className="hidden min-[420px]:inline-flex">
              <Link to={primaryHref}>{isAuthenticated ? "Workspace" : "Sign in"}</Link>
            </Button>
            <Button asChild>
              <Link to={primaryHref}>
                {isAuthenticated ? "Open workspace" : "Start free"}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-aurora absolute inset-0" />
        <div className="bg-grid absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-20 text-center sm:pt-28">
          <motion.div {...fadeUp}>
            <Badge
              variant="secondary"
              className="mb-6 h-7 gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 text-xs font-medium text-primary"
            >
              <Sparkles className="size-3.5" />
              {MODEL_COUNT} models · {FREE_MODEL_COUNT} free · one workspace
            </Badge>
            <h1 className="font-display mx-auto max-w-3xl text-[2.5rem] leading-[1.06] tracking-[-0.025em] sm:text-[4.25rem]">
              <span className="text-gradient">NovaNexus V2.27</span>
              <br />
              <span className="italic">one intelligence. infinite possibilities.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              A real AI operating system: an approval-gated agent swarm, cited deep research, image
              and design studio, PDF and CSV intelligence, voice chat, study sets, a live code
              studio and long-term memory — across {MODEL_COUNT} models.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" className="h-12 rounded-full px-7 text-base shadow-card" asChild>
                <Link to={primaryHref}>
                  {isAuthenticated ? "Open your workspace" : "Start free with Google"}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 rounded-full px-7 text-base"
                onClick={() =>
                  document.getElementById("models")?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Browse the model catalog
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Free to start · Bring your own keys · No hidden paid services
            </p>
          </motion.div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
                      <h2 className="font-display text-[2.1rem] leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
            Fifteen modules, one OS
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every module is a real, persistent workspace — not a landing-page promise. Where
            something needs a paid API, we say so instead of shipping a dead button.
          </p>
        </motion.div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((c, i) => (
            <motion.div
              key={c.name}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.05 }}
              className="group rounded-2xl border border-border bg-card p-5 shadow-bubble transition-all hover:-translate-y-1 hover:border-primary/25 hover:shadow-card"
            >
              <div className="brand-chip flex size-10 items-center justify-center rounded-xl border border-border/60 text-primary">
                <c.icon className="size-5" />
              </div>
              <h3 className="mt-4 font-semibold">{c.name}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{c.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Featured models */}
      <section id="models" className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <motion.div {...fadeUp} className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-[2.1rem] leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
                {MODEL_COUNT} specialist models
              </h2>
              <p className="mt-3 text-muted-foreground">
                A hand-tagged catalog spanning OpenAI, Anthropic, Google, Meta, Mistral, DeepSeek,
                Qwen, xAI and more — each with a clear task. {FREE_MODEL_COUNT} of them cost nothing
                to run. A few favorites:
              </p>
            </div>
            <Button variant="outline" className="shrink-0 rounded-full" asChild>
              <Link to={primaryHref}>
                Try them all
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </motion.div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((m, i) => (
              <motion.div
                key={m.slug}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.05 }}
                className="rounded-2xl border bg-card p-5 shadow-bubble"
              >
                <div className="flex items-center gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg border bg-background text-xs font-bold text-muted-foreground">
                    {m.vendor.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-tight">{m.name}</h3>
                    <p className="text-xs text-muted-foreground">{m.vendor}</p>
                  </div>
                  {m.free && (
                    <Badge
                      variant="secondary"
                      className="ml-auto shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400"
                    >
                      Free
                    </Badge>
                  )}
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{m.task}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.capabilities.map((cap) => (
                    <Badge key={cap} variant="secondary" className="text-[10px] font-medium uppercase tracking-wide">
                      {cap}
                    </Badge>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[2.1rem] leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
            From idea to artifact in three steps
          </h2>
        </motion.div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {WORKFLOW.map((w, i) => (
            <motion.div key={w.step} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }}>
              <div className="flex items-center gap-3">
                <span className="text-gradient text-3xl font-extrabold">{w.step}</span>
                <h3 className="font-semibold">{w.title}</h3>
              </div>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{w.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Founder */}
      <section className="px-4 pb-20">
        <motion.div
          {...fadeUp}
          className="mx-auto flex max-w-5xl flex-col gap-4 rounded-[24px] border border-border/60 bg-secondary/30 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10"
        >
          <div>
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Founder
            </p>
            <h2 className="mt-2 font-display text-2xl tracking-[-0.02em]">Sarvang Nagar</h2>
            <p className="mt-1 text-sm text-muted-foreground">Founder, NovaNexus</p>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            “NovaNexus is built so one person can think, make and ship with every model in one
            place — without handing their work to yet another silo.”
          </p>
        </motion.div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-24">
        <motion.div
          {...fadeUp}
          className="relative mx-auto max-w-5xl overflow-hidden rounded-[28px] border border-border/40 bg-[#16151c] px-4 py-16 text-center text-[#f4f1ea] shadow-card sm:px-6"
        >
          <div className="bg-aurora absolute inset-0 opacity-80" />
          <div className="relative">
            <NovaMark size={40} glow className="mx-auto mb-6" />
            <h2 className="font-display text-[2rem] leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
              Your entire AI toolkit, one login away
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-white/55">
              Create an account with Google, pick a model, and start making — conversations,
              files and generated media are saved to your workspace automatically.
            </p>
            <Button size="lg" className="mt-8 h-12 rounded-full px-8 text-base" asChild>
              <Link to={primaryHref}>
                {isAuthenticated ? "Open NovaNexus" : "Create your free account"}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <NovaMark size={26} />
            <span className="text-[0.84rem] font-semibold tracking-[-0.01em]">
              NovaNexus V2.27
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            © 2026 NovaNexus · Founded by Sarvang Nagar · Model access powered by OpenRouter
          </p>
        </div>
      </footer>
    </motion.div>
  );
}
