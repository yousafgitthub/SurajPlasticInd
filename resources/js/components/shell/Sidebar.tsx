"use client";

import { useEffect, useRef } from "react";
import { Link } from "@inertiajs/react";
import { useAppPathname as usePathname } from "@/lib/inertia-navigation";
import { X } from "lucide-react";
import { cx } from "@/lib/cx";
import { navGroups, settingsItem } from "@/lib/navigation";
import { Button } from "@/components/ui/Button";
import { useShell } from "./shell-context";

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed, mobileOpen, closeMobile } = useShell();
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    closeMobile();
  }, [pathname, closeMobile]);

  useEffect(() => {
    if (!mobileOpen) return;
    asideRef.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, closeMobile]);

  return (
    <aside
      ref={asideRef}
      id="app-sidebar"
      className={cx(
        "shell-animate fixed inset-y-0 left-0 z-40 flex h-screen max-h-screen w-[var(--sidebar-width)] flex-col overflow-hidden bg-brand-navy text-slate-200 transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed && "lg:w-[var(--sidebar-collapsed)]",
      )}
    >
      <div className={cx("flex items-center gap-3 px-4 pb-2 pt-4", collapsed && "lg:justify-center lg:px-2")}>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-emerald text-[13px] font-bold tracking-wide text-white">
          NS
        </div>
        <div className={cx("min-w-0", collapsed && "lg:hidden")}>
          <p className="truncate text-[13px] font-bold tracking-[0.04em] text-white">NEW SURAJ</p>
          <p className="truncate text-[11px] text-slate-400">Plastic Industry</p>
        </div>
        <Button
          variant="icon"
          className="on-navy ml-auto lg:hidden"
          aria-label="Close menu"
          onClick={closeMobile}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <nav aria-label="Primary" className="sidebar-scroll flex-1 overflow-y-auto pb-4">
        {navGroups.map((group, index) => (
          <div key={group.label}>
            <p className={cx("nav-group", index === 0 && "mt-2", collapsed && "lg:hidden")}>{group.label}</p>
            {group.items.map((entry) => {
              const active = pathname === entry.href;
              const Icon = entry.icon;
              return (
                <Link
                  key={entry.href}
                  href={entry.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? entry.label : undefined}
                  aria-label={entry.label}
                  className={cx("nav-link", active && "nav-link-active", collapsed && "lg:justify-center lg:px-2")}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className={cx("truncate", collapsed && "lg:hidden")}>{entry.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 py-3">
        <Link
          href={settingsItem.href}
          aria-current={pathname === settingsItem.href ? "page" : undefined}
          title={collapsed ? settingsItem.label : undefined}
          aria-label={settingsItem.label}
          className={cx(
            "nav-link",
            pathname === settingsItem.href && "nav-link-active",
            collapsed && "lg:justify-center lg:px-2",
          )}
        >
          <settingsItem.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
          <span className={cx("truncate", collapsed && "lg:hidden")}>{settingsItem.label}</span>
        </Link>
      </div>
    </aside>
  );
}
