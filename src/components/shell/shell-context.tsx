"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "suraj-plastic.sidebar-collapsed";

type ShellValue = {
  collapsed: boolean;
  mobileOpen: boolean;
  isDesktop: boolean;
  toggleNavigation: () => void;
  closeMobile: () => void;
};

const ShellContext = createContext<ShellValue | null>(null);

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem(STORAGE_KEY) === "1") setCollapsed(true);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const apply = () => {
      setIsDesktop(media.matches);
      if (media.matches) setMobileOpen(false);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const toggleNavigation = useCallback(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setCollapsed((current) => {
        const next = !current;
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
        return next;
      });
      return;
    }
    setMobileOpen((open) => !open);
  }, []);

  const value = useMemo<ShellValue>(
    () => ({
      collapsed,
      mobileOpen,
      isDesktop,
      closeMobile,
      toggleNavigation,
    }),
    [collapsed, mobileOpen, isDesktop, closeMobile, toggleNavigation],
  );

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell must be used within ShellProvider");
  return value;
}
