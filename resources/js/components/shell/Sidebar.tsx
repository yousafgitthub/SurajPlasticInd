"use client";

import { useEffect, useRef } from "react";
import { Link } from "@inertiajs/react";
import { useAppPathname as usePathname } from "@/lib/inertia-navigation";
import { X } from "lucide-react";
import { cx } from "@/lib/cx";
import { navGroups, settingsItem } from "@/lib/navigation";
import { Button } from "@/components/ui/Button";
import { brandLogoSrc, BRAND_LOGO_HEIGHT, BRAND_LOGO_WIDTH, BRAND_NAME } from "@/lib/brand";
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
      <div className={cx("sidebar-brand flex items-center gap-3", collapsed && "lg:justify-center lg:px-2")}>
        <div className="sidebar-logo">
          <img src={brandLogoSrc()} alt={BRAND_NAME} width={BRAND_LOGO_WIDTH} height={BRAND_LOGO_HEIGHT} />
        </div>
        <div className={cx("min-w-0", collapsed && "lg:hidden")}>
          <p className="sidebar-brand-title truncate">NEW SURAJ</p>
          <p className="sidebar-brand-sub truncate">Plastic Industry · MIS</p>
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

      <nav aria-label="Primary" className="sidebar-scroll flex-1 overflow-y-auto overscroll-contain pb-2">
        {navGroups.map((group, index) => (
          <div key={group.label}>
            <p className={cx("nav-group", index === 0 && "mt-2", collapsed && "lg:hidden")}>{group.label}</p>
            {group.items.map((entry) => {
              const active = !entry.openInNewTab && pathname === entry.href;
              const Icon = entry.icon;
              const className = cx("nav-link", active && "nav-link-active", collapsed && "lg:justify-center lg:px-2");
              if (entry.openInNewTab) {
                return (
                  <a
                    key={entry.href}
                    href={entry.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={collapsed ? entry.label : undefined}
                    aria-label={entry.label}
                    className={className}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    <span className={cx("truncate", collapsed && "lg:hidden")}>{entry.label}</span>
                  </a>
                );
              }
              return (
                <Link
                  key={entry.href}
                  href={entry.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? entry.label : undefined}
                  aria-label={entry.label}
                  className={className}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className={cx("truncate", collapsed && "lg:hidden")}>{entry.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-skyline" aria-hidden />
      <div className="shrink-0 border-t border-white/10 bg-[rgba(0,0,0,0.12)] py-2">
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
