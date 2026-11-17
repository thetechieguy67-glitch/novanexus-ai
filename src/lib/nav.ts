import {
  BarChart3,
  Boxes,
  Brain,
  Code2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mic,
  Search,
  Settings2,
  Sparkles,
  Store,
  Users,
  Wand2,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: typeof LayoutDashboard;
  accent: string;
  key?: string;
  group: "core" | "create" | "system";
}

export const NAV: NavItem[] = [
  {
    to: "/app",
    label: "Dashboard",
    short: "Overview",
    icon: LayoutDashboard,
    accent: "from-sky-400 to-indigo-500",
    key: "1",
    group: "core",
  },
  {
    to: "/workspace",
    label: "Chat",
    short: "All models",
    icon: Sparkles,
    accent: "from-violet-400 to-fuchsia-500",
    key: "2",
    group: "core",
  },
  {
    to: "/app/research",
    label: "Deep Research",
    short: "Cited reports",
    icon: Search,
    accent: "from-cyan-400 to-blue-500",
    key: "3",
    group: "core",
  },
  {
    to: "/app/agents",
    label: "Agent Swarm",
    short: "12 specialists",
    icon: Users,
    accent: "from-indigo-400 to-fuchsia-500",
    key: "4",
    group: "core",
  },
  {
    to: "/app/studio",
    label: "Studio",
    short: "Image · design · decks",
    icon: Wand2,
    accent: "from-fuchsia-400 to-rose-500",
    key: "5",
    group: "create",
  },
  {
    to: "/app/data",
    label: "Data Lab",
    short: "CSV → charts",
    icon: BarChart3,
    accent: "from-emerald-400 to-teal-500",
    key: "6",
    group: "create",
  },
  {
    to: "/app/docs",
    label: "Documents",
    short: "PDF intelligence",
    icon: FileText,
    accent: "from-amber-400 to-orange-500",
    key: "7",
    group: "create",
  },
  {
    to: "/app/study",
    label: "Study",
    short: "Quizzes · flashcards",
    icon: GraduationCap,
    accent: "from-violet-400 to-indigo-500",
    key: "8",
    group: "create",
  },
  {
    to: "/app/dev",
    label: "Dev Studio",
    short: "Editor · preview",
    icon: Code2,
    accent: "from-emerald-400 to-cyan-500",
    group: "create",
  },
  {
    to: "/app/voice",
    label: "Voice",
    short: "Talk & listen",
    icon: Mic,
    accent: "from-rose-400 to-pink-500",
    key: "9",
    group: "create",
  },
  {
    to: "/app/assistants",
    label: "Assistants",
    short: "Custom personas",
    icon: Boxes,
    accent: "from-indigo-400 to-violet-500",
    group: "system",
  },
  {
    to: "/app/marketplace",
    label: "Marketplace",
    short: "Agents · assistants",
    icon: Store,
    accent: "from-amber-400 to-rose-500",
    group: "system",
  },
  {
    to: "/app/memory",
    label: "Memory",
    short: "Long-term context",
    icon: Brain,
    accent: "from-purple-400 to-indigo-500",
    group: "system",
  },
  {
    to: "/app/settings",
    label: "Personal AI",
    short: "Instructions · prompts · data",
    icon: Settings2,
    accent: "from-slate-300 to-indigo-400",
    group: "system",
  },
  {
    to: "/app/availability",
    label: "Availability",
    short: "What is real",
    icon: Sparkles,
    accent: "from-slate-400 to-slate-500",
    group: "system",
  },
];

export const NAV_GROUPS: { id: NavItem["group"]; label: string }[] = [
  { id: "core", label: "Core" },
  { id: "create", label: "Create & analyse" },
  { id: "system", label: "System" },
];
