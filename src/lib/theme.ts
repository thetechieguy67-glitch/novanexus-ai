import { useSyncExternalStore } from "react";

export type NovaTheme = "light" | "dark";

const STORAGE_KEY = "nova-theme";
const EVENT = "nova-theme-change";

function readStored(): NovaTheme | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(STORAGE_KEY);
  return value === "light" || value === "dark" ? value : null;
}

/** Stored preference wins; otherwise follow the OS. */
export function initialTheme(): NovaTheme {
  const stored = readStored();
  if (stored) return stored;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

let current: NovaTheme = initialTheme();
const listeners = new Set<() => void>();

export function setTheme(theme: NovaTheme) {
  current = theme;
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem(STORAGE_KEY, theme);
  }
  listeners.forEach((fn) => fn());
  window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }));
}

export function toggleTheme() {
  setTheme(current === "dark" ? "light" : "dark");
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Shared theme state — every surface stays in sync, no provider needed. */
export function useNovaTheme(): { theme: NovaTheme; setTheme: (t: NovaTheme) => void; toggle: () => void } {
  const theme = useSyncExternalStore(
    subscribe,
    () => current,
    () => "light" as NovaTheme,
  );
  return { theme, setTheme, toggle: toggleTheme };
}

/** Apply persisted/system theme before first paint (called once at boot). */
export function bootTheme() {
  const theme = initialTheme();
  current = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
}
