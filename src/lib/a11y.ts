import { useSyncExternalStore } from "react";

/**
 * Device-level accessibility preferences. These are presentation-only — they
 * never change stored content — so localStorage is the right home.
 */
export interface A11yPrefs {
  scale: number; // root font scale, 0.9 – 1.3
  reduceMotion: boolean;
  underlineLinks: boolean;
}

const KEY = "nova-a11y";
const EVENT = "nova-a11y-change";

const DEFAULTS: A11yPrefs = { scale: 1, reduceMotion: false, underlineLinks: false };

function read(): A11yPrefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<A11yPrefs>;
    return {
      scale: typeof parsed.scale === "number" ? Math.min(1.3, Math.max(0.9, parsed.scale)) : 1,
      reduceMotion: !!parsed.reduceMotion,
      underlineLinks: !!parsed.underlineLinks,
    };
  } catch {
    return DEFAULTS;
  }
}

let current: A11yPrefs = read();
const listeners = new Set<() => void>();

export function applyA11y(prefs: A11yPrefs) {
  current = prefs;
  const root = document.documentElement;
  root.style.fontSize = `${Math.round(16 * prefs.scale * 100) / 100}px`;
  root.dataset.reduceMotion = prefs.reduceMotion ? "true" : "false";
  root.dataset.underlineLinks = prefs.underlineLinks ? "true" : "false";
  window.localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((fn) => fn());
  window.dispatchEvent(new CustomEvent(EVENT, { detail: prefs }));
}

export function setA11y(patch: Partial<A11yPrefs>) {
  applyA11y({ ...current, ...patch });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useA11y() {
  const prefs = useSyncExternalStore(subscribe, () => current, () => DEFAULTS);
  return { prefs, setA11y };
}

/** Applied at boot so the preference survives reloads without a flash. */
export function bootA11y() {
  const prefs = read();
  current = prefs;
  const root = document.documentElement;
  root.style.fontSize = `${Math.round(16 * prefs.scale * 100) / 100}px`;
  root.dataset.reduceMotion = prefs.reduceMotion ? "true" : "false";
  root.dataset.underlineLinks = prefs.underlineLinks ? "true" : "false";
}
