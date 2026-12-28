import { useEffect, useState } from "react";

export type UiLanguage = "en" | "ur";

const STORAGE_KEY = "suraj-plastic.ui-language";

export function readUiLanguage(): UiLanguage {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "ur" ? "ur" : "en";
  } catch {
    return "en";
  }
}

export function applyUiLanguage(language: UiLanguage): void {
  const root = document.documentElement;
  root.lang = language === "ur" ? "ur" : "en";
  root.dir = language === "ur" ? "rtl" : "ltr";
  root.classList.toggle("ui-urdu", language === "ur");
}

export function setUiLanguage(language: UiLanguage): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Keep the on-screen layout even if the browser blocks storage.
  }
  applyUiLanguage(language);
  window.dispatchEvent(new Event("suraj-ui-language"));
}

export function useUiLanguage(): UiLanguage {
  const [language, setLanguage] = useState<UiLanguage>(() =>
    typeof window === "undefined" ? "en" : readUiLanguage(),
  );

  useEffect(() => {
    const sync = () => setLanguage(readUiLanguage());
    sync();
    window.addEventListener("suraj-ui-language", sync);
    return () => window.removeEventListener("suraj-ui-language", sync);
  }, []);

  return language;
}
