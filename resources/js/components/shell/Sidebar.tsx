"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@inertiajs/react";
import { useAppPathname as usePathname } from "@/lib/inertia-navigation";
import { ChevronDown, X } from "lucide-react";
import { cx } from "@/lib/cx";
import { navGroupLabel, navGroups, navItemLabel, settingsItem, type NavGroup, type NavItem } from "@/lib/navigation";
import { t } from "@/lib/labels";
import { Button } from "@/components/ui/Button";
import { brandLogoSrc, BRAND_LOGO_HEIGHT, BRAND_LOGO_WIDTH, BRAND_NAME } from "@/lib/brand";
import { useShell } from "./shell-context";

const GROUP_STORAGE_KEY = "suraj-plastic.sidebar-groups";
const FLYOUT_CLOSE_MS = 140;

function groupContainsPath(group: NavGroup, pathname: string) {
  return group.items.some((entry) => !entry.openInNewTab && (pathname === entry.href || pathname.startsWith(`${entry.href}/`)));
}

function readStoredGroups(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(GROUP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

type FlyoutState = {
  group: NavGroup;
  top: number;
  left: number;
};

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed, mobileOpen, closeMobile, isDesktop } = useShell();
  const asideRef = useRef<HTMLElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const flyoutMode = collapsed && isDesktop;
  const currentGroup = useMemo(
    () => navGroups.find((group) => groupContainsPath(group, pathname))?.label ?? null,
    [pathname],
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [flyout, setFlyout] = useState<FlyoutState | null>(null);

  const clearCloseTimer = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const closeFlyout = () => {
    clearCloseTimer();
    setFlyout(null);
  };

  const scheduleCloseFlyout = () => {
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => {
      setFlyout(null);
      closeTimer.current = null;
    }, FLYOUT_CLOSE_MS);
  };

  const openFlyout = (group: NavGroup, anchor: HTMLElement) => {
    if (!flyoutMode) return;
    clearCloseTimer();
    const rect = anchor.getBoundingClientRect();
    const rtl = document.documentElement.dir === "rtl";
    const width = 240;
    const left = rtl ? Math.max(8, rect.left - width - 8) : Math.min(window.innerWidth - width - 8, rect.right + 8);
    setFlyout({
      group,
      top: rect.top,
      left,
    });
  };

  useEffect(() => {
    closeMobile();
    closeFlyout();
  }, [pathname, closeMobile]);

  useEffect(() => {
    if (!flyoutMode) closeFlyout();
  }, [flyoutMode]);

  useEffect(() => {
    const stored = readStoredGroups();
    if (currentGroup) stored[currentGroup] = true;
    setOpenGroups(stored);
    window.localStorage.setItem(GROUP_STORAGE_KEY, JSON.stringify(stored));
  }, [currentGroup]);

  useEffect(() => {
    if (!mobileOpen) return;
    asideRef.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, closeMobile]);

  useEffect(() => {
    if (!flyout) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (flyoutRef.current?.contains(target)) return;
      if (asideRef.current?.contains(target)) return;
      closeFlyout();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFlyout();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [flyout]);

  useEffect(() => () => clearCloseTimer(), []);

  useLayoutEffect(() => {
    if (!flyout || !flyoutRef.current) return;
    const panel = flyoutRef.current;
    const height = panel.offsetHeight;
    const maxTop = Math.max(8, window.innerHeight - height - 8);
    const nextTop = Math.min(Math.max(8, flyout.top), maxTop);
    if (nextTop !== flyout.top) {
      setFlyout((current) => (current ? { ...current, top: nextTop } : current));
    }
  }, [flyout]);

  const toggleGroup = (label: string) => {
    setOpenGroups((current) => {
      const next = { ...current, [label]: !current[label] };
      window.localStorage.setItem(GROUP_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  return (
    <aside
      ref={asideRef}
      id="app-sidebar"
      className={cx(
        "shell-animate fixed inset-y-0 start-0 z-40 flex h-screen max-h-screen w-[var(--sidebar-width)] flex-col overflow-hidden bg-brand-navy text-slate-200 transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed && "sidebar-collapsed lg:w-[var(--sidebar-collapsed)]",
      )}
    >
      <div className={cx("sidebar-brand flex items-center gap-3", collapsed && "lg:justify-center lg:px-2")}>
        <div className="sidebar-logo">
          <img src={brandLogoSrc()} alt={BRAND_NAME} width={BRAND_LOGO_WIDTH} height={BRAND_LOGO_HEIGHT} />
        </div>
        <div className={cx("min-w-0", collapsed && "lg:hidden")} dir="ltr">
          <p className="sidebar-brand-title truncate">NEW SURAJ</p>
          <p className="sidebar-brand-sub truncate">Plastic Industry · MIS</p>
        </div>
        <Button
          variant="icon"
          className="on-navy ms-auto lg:hidden"
          aria-label={t("closeMenu")}
          onClick={closeMobile}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <nav aria-label={t("primaryNav")} className="sidebar-scroll flex-1 overflow-y-auto overscroll-contain pb-2">
        {flyoutMode
          ? navGroups.map((group, index) => {
              const Icon = group.icon;
              const active = groupContainsPath(group, pathname);
              const open = flyout?.group.label === group.label;
              return (
                <button
                  key={group.label}
                  type="button"
                  className={cx(
                    "nav-link w-[calc(100%-20px)] lg:justify-center lg:px-2",
                    index === 0 && "mt-2",
                    active && "nav-link-active",
                    open && !active && "nav-link-flyout-open",
                  )}
                  aria-label={navGroupLabel(group)}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  title={navGroupLabel(group)}
                  onMouseEnter={(event) => openFlyout(group, event.currentTarget)}
                  onMouseLeave={scheduleCloseFlyout}
                  onFocus={(event) => openFlyout(group, event.currentTarget)}
                  onClick={(event) => openFlyout(group, event.currentTarget)}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                </button>
              );
            })
          : navGroups.map((group, index) => {
              const open = Boolean(openGroups[group.label]);
              const panelId = `nav-group-${group.label.toLowerCase().replace(/\s+/g, "-")}`;
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    className={cx("nav-group-toggle", index === 0 && "mt-2", collapsed && "lg:hidden")}
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => toggleGroup(group.label)}
                  >
                    <span>{navGroupLabel(group)}</span>
                    <ChevronDown className={cx("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
                  </button>
                  <div id={panelId} hidden={!open} className="nav-group-panel">
                    {group.items.map((entry) => (
                      <NavEntry key={entry.href} entry={entry} pathname={pathname} collapsed={collapsed} />
                    ))}
                  </div>
                </div>
              );
            })}
      </nav>

      <div className="sidebar-skyline" aria-hidden />
      <div className="shrink-0 border-t border-white/10 bg-[rgba(0,0,0,0.12)] py-2">
        <Link
          href={settingsItem.href}
          aria-current={pathname === settingsItem.href ? "page" : undefined}
          title={collapsed ? navItemLabel(settingsItem) : undefined}
          aria-label={navItemLabel(settingsItem)}
          className={cx(
            "nav-link",
            pathname === settingsItem.href && "nav-link-active",
            collapsed && "lg:justify-center lg:px-2",
          )}
        >
          <settingsItem.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
          <span className={cx("truncate", collapsed && "lg:hidden")}>{navItemLabel(settingsItem)}</span>
        </Link>
      </div>

      {flyout && flyoutMode
        ? createPortal(
            <div
              ref={flyoutRef}
              className="sidebar-flyout"
              role="menu"
              aria-label={navGroupLabel(flyout.group)}
              style={{ top: flyout.top, left: flyout.left }}
              onMouseEnter={clearCloseTimer}
              onMouseLeave={scheduleCloseFlyout}
            >
              <p className="sidebar-flyout-title">{navGroupLabel(flyout.group)}</p>
              {flyout.group.items.map((entry) => (
                <NavEntry
                  key={entry.href}
                  entry={entry}
                  pathname={pathname}
                  collapsed={false}
                  menuItem
                  onNavigate={closeFlyout}
                />
              ))}
            </div>,
            document.body,
          )
        : null}
    </aside>
  );
}

function NavEntry({
  entry,
  pathname,
  collapsed,
  menuItem = false,
  onNavigate,
}: {
  entry: NavItem;
  pathname: string;
  collapsed: boolean;
  menuItem?: boolean;
  onNavigate?: () => void;
}) {
  const active = !entry.openInNewTab && pathname === entry.href;
  const Icon = entry.icon;
  const className = cx("nav-link", active && "nav-link-active", collapsed && "lg:justify-center lg:px-2");
  if (entry.openInNewTab) {
    return (
      <a
        href={entry.href}
        target="_blank"
        rel="noopener noreferrer"
        title={collapsed ? navItemLabel(entry) : undefined}
        aria-label={navItemLabel(entry)}
        className={className}
        role={menuItem ? "menuitem" : undefined}
        onClick={onNavigate}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
        <span className={cx("truncate", collapsed && "lg:hidden")}>{navItemLabel(entry)}</span>
      </a>
    );
  }
  return (
    <Link
      href={entry.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? navItemLabel(entry) : undefined}
      aria-label={navItemLabel(entry)}
      className={className}
      role={menuItem ? "menuitem" : undefined}
      onClick={onNavigate}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
      <span className={cx("truncate", collapsed && "lg:hidden")}>{navItemLabel(entry)}</span>
    </Link>
  );
}
