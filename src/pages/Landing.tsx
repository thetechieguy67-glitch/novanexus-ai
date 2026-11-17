import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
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
  ShieldCheck,
  Sparkles,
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

function NovaLogo({ size = 36 }: { size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-sky-500 text-primary-foreground shadow-bubble"
      style={{ width: size, height: size }}
    >
      <svg
        width={size * 0.55}
        height={size * 0.55}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
      </svg>
    </div>
  );
}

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
];

const WORKFLOW = [
  { step: "01", title: "Sign in with Google", desc: "Your account keeps every conversation and file safe and separate." },
  { step: "02", title: "Pick a model & task", desc: `Choose from ${MODEL_COUNT} live OpenRouter models — ${FREE_MODEL_COUNT} of them free — each tagged with the job it does best.` },
  { step: "03", title: "Create & keep", desc: "Chat, generate media, build sites — everything lands in your workspace." },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const primaryHref = isAuthenticated ? "/app" : "/auth?returnTo=%2Fapp";
  const featured = MODEL_CATALOG.filter((m) => m.featured);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <NovaLogo size={34} />
          <span className="text-lg font-semibold tracking-tight">NovaNexus</span>
          <Badge variant="secondary" className="rounded-full text-[10px] font-semibold tracking-wider">
            V2.27
          </Badge>
          <nav className="ml-auto flex items-center gap-1.5">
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
            <h1 className="mx-auto max-w-3xl text-[2rem] font-extrabold leading-[1.12] tracking-tight sm:text-6xl">
              <span className="text-gradient">NovaNexus V2.27</span>
              <br />
              one intelligence. infinite possibilities.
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
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Fourteen modules, one OS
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
              className="group rounded-2xl border bg-card p-5 shadow-bubble transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-card"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors group-hover:bg-primary/12">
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
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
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
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">From idea to artifact in three steps</h2>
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

      {/* CTA */}
      <section className="px-4 pb-24">
        <motion.div
          {...fadeUp}
          className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-[#0B0D14] px-4 py-16 text-center text-white shadow-card sm:px-6"
        >
          <div className="bg-aurora absolute inset-0 opacity-70" />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Your entire AI toolkit, one login away
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-white/60">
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
            <NovaLogo size={28} />
            <span className="text-sm font-semibold">NovaNexus V2.26</span>
          </div>
          <p className="text-xs text-muted-foreground">
            © 2026 NovaNexus · Model access powered by OpenRouter
          </p>
        </div>
      </footer>
    </motion.div>
  );
}
