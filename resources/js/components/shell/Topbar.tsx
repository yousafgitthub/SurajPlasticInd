"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import { useAppRouter as useRouter } from "@/lib/inertia-navigation";
import { Bell, Calendar, ChevronDown, Menu, Search } from "lucide-react";
import { searchNav, type NavItem } from "@/lib/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";
import { useShell } from "./shell-context";

type Panel = "date" | "notifications" | "user";

function formatShort(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`;
}

function formatLong(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).format(date);
}

type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
};

type SharedProps = {
  auth: { user: AuthUser | null };
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Topbar() {
  const inertiaRouter = useRouter();
  const { auth } = usePage<SharedProps>().props;
  const user = auth.user;
  const { toggleNavigation, isDesktop, collapsed, mobileOpen } = useShell();
  const [now] = useState(() => new Date());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const headerRef = useRef<HTMLElement>(null);
  const resultsId = useId();
  const results = searchNav(query);

  const focusSearch = () => {
    const nodes = headerRef.current?.querySelectorAll<HTMLInputElement>('input[aria-label="Search pages"]');
    const visible = Array.from(nodes ?? []).find((node) => node.getClientRects().length > 0);
    (visible ?? nodes?.[0])?.focus();
  };

  useEffect(() => {
    if (!focusTick) return;
    focusSearch();
  }, [focusTick, mobileSearch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.matchMedia("(max-width: 767px)").matches) setMobileSearch(true);
        setFocusTick((tick) => tick + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!panel && !searchOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setPanel(null);
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [panel, searchOpen]);

  const openResult = (entry: NavItem) => {
    setQuery("");
    setSearchOpen(false);
    setMobileSearch(false);
    inertiaRouter.push(entry.href);
  };

  const togglePanel = (next: Panel) => {
    setSearchOpen(false);
    setPanel((current) => (current === next ? null : next));
  };

  return (
    <header ref={headerRef} className="topbar sticky top-0 z-20">
      <div className="topbar-inner">
        <Button
          variant="icon"
          aria-label={isDesktop ? (collapsed ? "Expand sidebar" : "Collapse sidebar") : mobileOpen ? "Close menu" : "Open menu"}
          aria-controls="app-sidebar"
          aria-expanded={isDesktop ? !collapsed : mobileOpen}
          onClick={toggleNavigation}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="relative hidden min-w-0 flex-1 md:block md:max-w-xl">
          <SearchBox
            query={query}
            results={results}
            resultsId={resultsId}
            open={searchOpen && query.trim().length > 0}
            onQuery={(value) => {
              setQuery(value);
              setSearchOpen(true);
              setPanel(null);
            }}
            onOpenResult={openResult}
            onClose={() => setSearchOpen(false)}
          />
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button
            variant="icon"
            className="md:hidden"
            aria-label="Search"
            aria-expanded={mobileSearch}
            onClick={() => {
              setMobileSearch((open) => !open);
              setPanel(null);
            }}
          >
            <Search className="h-4 w-4" />
          </Button>

          <div className="relative">
            <button type="button" className="header-chip text-brand-muted" onClick={() => togglePanel("date")}>
              <Calendar className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline" suppressHydrationWarning>
                {formatShort(now)}
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" aria-hidden />
            </button>
            {panel === "date" && (
              <div className="popover right-0 w-64">
                <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-brand-muted">Factory date</p>
                <p className="px-2 py-2 text-sm font-semibold" suppressHydrationWarning>
                  {formatLong(now)}
                </p>
                <p className="px-2 pb-1 text-xs text-brand-muted">Times use Pakistan time (PKT).</p>
              </div>
            )}
          </div>

          <div className="relative">
            <Button
              variant="icon"
              aria-label="Notifications"
              aria-expanded={panel === "notifications"}
              onClick={() => togglePanel("notifications")}
            >
              <Bell className="h-4 w-4" />
              <span className="topbar-bell-dot" aria-hidden />
            </Button>
            {panel === "notifications" && (
              <div className="popover right-0 w-72">
                <p className="px-2 py-1 text-sm font-semibold">Notifications</p>
                <p className="px-2 pb-2 text-sm text-brand-muted">No notifications yet.</p>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              className="header-chip px-1.5"
              aria-expanded={panel === "user"}
              aria-haspopup="menu"
              onClick={() => togglePanel("user")}
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-emerald text-xs font-bold text-white">
                {user ? initials(user.name) : "?"}
              </span>
              <span className="hidden text-sm font-semibold text-brand-text md:inline">{user?.name ?? "Signed in"}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-brand-muted sm:inline" aria-hidden />
            </button>
            {panel === "user" && (
              <div className="popover right-0 w-64" role="menu">
                <p className="px-2 pt-1 text-sm font-semibold">{user?.name}</p>
                <p className="px-2 text-xs text-brand-muted">{user?.email}</p>
                <p className="px-2 pb-2 text-xs text-brand-muted">{user?.role_label ?? user?.role}</p>
                <Link href="/settings" className="menu-item" role="menuitem" onClick={() => setPanel(null)}>
                  Settings
                </Link>
                {user?.role === "admin" && (
                  <Link href="/administration" className="menu-item" role="menuitem" onClick={() => setPanel(null)}>
                    Administration
                  </Link>
                )}
                <button
                  type="button"
                  className="menu-item w-full text-left"
                  role="menuitem"
                  onClick={() => {
                    setPanel(null);
                    router.post("/logout");
                  }}
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileSearch && (
        <div className="border-t border-brand-border px-3 py-3 md:hidden">
          <SearchBox
            autoFocus
            query={query}
            results={results}
            resultsId={`${resultsId}-mobile`}
            open={query.trim().length > 0}
            onQuery={(value) => {
              setQuery(value);
              setSearchOpen(true);
            }}
            onOpenResult={openResult}
            onClose={() => setMobileSearch(false)}
          />
        </div>
      )}
    </header>
  );
}

function SearchBox({
  query,
  results,
  resultsId,
  open,
  onQuery,
  onOpenResult,
  onClose,
  autoFocus,
}: {
  query: string;
  results: NavItem[];
  resultsId: string;
  open: boolean;
  onQuery: (value: string) => void;
  onOpenResult: (entry: NavItem) => void;
  onClose: () => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden />
      <Input
        value={query}
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder="Search anything..."
        aria-label="Search pages"
        aria-expanded={open}
        aria-controls={resultsId}
        role="combobox"
        className="input-search"
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onQuery("");
            onClose();
            event.currentTarget.blur();
          }
          if (event.key === "Enter" && results[0]) {
            event.preventDefault();
            onOpenResult(results[0]);
          }
        }}
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-brand-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-brand-muted lg:inline">
        Ctrl+K
      </kbd>
      {open && (
        <div id={resultsId} role="listbox" className="popover left-0 right-0 max-h-72 overflow-y-auto p-1">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-brand-muted">No matching pages.</p>
          ) : (
            results.map((entry) => (
              <button
                key={entry.href}
                type="button"
                role="option"
                className="menu-item justify-between"
                onClick={() => onOpenResult(entry)}
              >
                <span>{entry.label}</span>
                <span className="text-xs text-brand-muted">{entry.group}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
