import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

const KEY = "fieldbook-theme";

export type ThemeChoice = "light" | "dark" | "system";

export function readTheme(): ThemeChoice {
  if (typeof localStorage === "undefined") return "system";
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark" || saved === "system") return saved;
  return "system";
}

export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
}

function isDark(choice: ThemeChoice): boolean {
  if (choice === "dark") return true;
  if (choice === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const current = readTheme();
      setChoice(current);
      applyTheme(current);
      setDark(isDark(current));
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  function choose(next: ThemeChoice) {
    localStorage.setItem(KEY, next);
    setChoice(next);
    applyTheme(next);
    setDark(isDark(next));
  }

  function toggle() {
    choose(dark ? "light" : "dark");
  }

  return { choice, dark, choose, toggle };
}

export function ThemeSwitch({ className = "" }: { className?: string }) {
  const { dark, toggle } = useTheme();
  return (
    <button type="button" className={className} aria-label={dark ? "Switch to light" : "Switch to dark"} onClick={toggle}>
      {dark ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  );
}

export function ThemeRow({ className = "" }: { className?: string }) {
  const { dark, toggle } = useTheme();
  return (
    <button type="button" className={className} onClick={toggle}>
      {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
