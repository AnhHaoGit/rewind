"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";

/** Runs while the HTML is parsed, so the page never flashes the wrong theme. */
const SCRIPT = `(function(){var q=matchMedia("(prefers-color-scheme: dark)");window.__theme=function(){var t=null;try{t=localStorage.getItem("theme")}catch(e){}var d=t==="dark"||(t!=="light"&&q.matches);document.documentElement.dataset.theme=d?"dark":"light";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.content=d?"#000000":"#ffffff"})};window.__theme();q.addEventListener("change",window.__theme)})()`;

export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}

const listeners = new Set<() => void>();
const read = (): Theme => {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
};

export function useTheme() {
  const theme = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => "system" as Theme,
  );
  const setTheme = (t: Theme) => {
    try {
      localStorage.setItem("theme", t);
    } catch {}
    (window as unknown as { __theme?: () => void }).__theme?.();
    listeners.forEach((l) => l());
  };
  return [theme, setTheme] as const;
}
