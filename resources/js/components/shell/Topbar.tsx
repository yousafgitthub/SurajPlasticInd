"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import { useAppRouter as useRouter } from "@/lib/inertia-navigation";
import { Bell, Calendar, ChevronDown, Menu, Search } from "lucide-react";
import { navItemLabel, searchNav } from "@/lib/navigation";
import { formatPkr } from "@/lib/format";
import { t, type LabelKey } from "@/lib/labels";
import { readUiLanguage } from "@/lib/uiLanguage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";
import { LanguageSwitch } from "./LanguageSwitch";
import { useShell } from "./shell-context";

type Panel = "date" | "notifications" | "user";

type SearchHit = {
  id: string | number;
  label: string;
  detail: string | null;
  amount: number | null;
  tone: "receive" | "pay" | "neutral" | null;
  href: string;
};

type SearchGroup = {
  type: string;
  label: string;
  items: SearchHit[];
};

const GROUP_LABELS: Record<string, LabelKey> = {
  people: "people",
  invoices: "salesBills",
  purchases: "purchases",
  orders: "orders",
  payments: "payments",
  expenses: "expenses",
  products: "products",
  pages: "pages",
};

function groupLabel(type: string): string {
  const key = GROUP_LABELS[type];
  return key ? t(key) : type;
}

const UR_WEEKDAYS_SHORT = ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"];
const UR_WEEKDAYS_LONG = ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"];
const UR_MONTHS = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];

function karachiParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "numeric",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    weekdayIndex: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")),
    day: get("day"),
    monthIndex: Number(get("month")) - 1,
    year: get("year"),
  };
}

function formatShort(date: Date) {
  if (readUiLanguage() === "ur") {
    const parts = karachiParts(date);
    return `${UR_WEEKDAYS_SHORT[parts.weekdayIndex] ?? ""}، ${parts.day} ${UR_MONTHS[parts.monthIndex] ?? ""} ${parts.year}`;
  }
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
  if (readUiLanguage() === "ur") {
    const parts = karachiParts(date);
    return `${UR_WEEKDAYS_LONG[parts.weekdayIndex] ?? ""}، ${Number(parts.day)} ${UR_MONTHS[parts.monthIndex] ?? ""} ${parts.year}`;
  }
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
  const [remoteGroups, setRemoteGroups] = useState<SearchGroup[]>([]);
  const [searching, setSearching] = useState(false);
  const pageHits = searchNav(query).map((entry) => ({
    id: entry.href,
    label: navItemLabel(entry),
    detail: t(entry.groupKey),
    amount: null,
    tone: null,
    href: entry.href,
  }));
  const groups: SearchGroup[] = [
    ...remoteGroups,
    ...(pageHits.length > 0 ? [{ type: "pages", label: t("pages"), items: pageHits }] : []),
  ];
  const firstHit = groups.flatMap((group) => group.items)[0] ?? null;

  const focusSearch = () => {
    const nodes = headerRef.current?.querySelectorAll<HTMLInputElement>(`input[aria-label="${t("search")}"]`);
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

  useEffect(() => {
    const needle = query.trim();
    if (needle === "") {
      setRemoteGroups([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/search?q=${encodeURIComponent(needle)}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { groups: [] }))
        .then((payload: { groups?: Array<{ type: string; items: SearchHit[] }> }) => {
          setRemoteGroups((payload.groups ?? []).map((group) => ({
            type: group.type,
            label: groupLabel(group.type),
            items: group.items,
          })));
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setRemoteGroups([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const openResult = (entry: SearchHit) => {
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
          aria-label={isDesktop ? (collapsed ? t("expandSidebar") : t("collapseSidebar")) : mobileOpen ? t("closeMenu") : t("openMenu")}
          aria-controls="app-sidebar"
          aria-expanded={isDesktop ? !collapsed : mobileOpen}
          onClick={toggleNavigation}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="relative hidden min-w-0 flex-1 lg:block lg:max-w-xl">
          <SearchBox
            query={query}
            groups={groups}
            firstHit={firstHit}
            searching={searching}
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

        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <LanguageSwitch />
          <Button
            variant="icon"
            className="lg:hidden"
            aria-label={t("search")}
            aria-expanded={mobileSearch}
            onClick={() => {
              setMobileSearch((open) => !open);
              setPanel(null);
            }}
          >
            <Search className="h-4 w-4" />
          </Button>

          <div className="relative">
            <button
              type="button"
              className="header-chip text-brand-muted"
              aria-label={t("factoryDate")}
              aria-expanded={panel === "date"}
              onClick={() => togglePanel("date")}
            >
              <Calendar className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline" suppressHydrationWarning>
                {formatShort(now)}
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" aria-hidden />
            </button>
            {panel === "date" && (
              <div className="popover end-0 w-64">
                <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-brand-muted">{t("factoryDate")}</p>
                <p className="px-2 py-2 text-sm font-semibold" suppressHydrationWarning>
                  {formatLong(now)}
                </p>
                <p className="px-2 pb-1 text-xs text-brand-muted">{t("pakistanTime")}</p>
              </div>
            )}
          </div>

          <div className="relative">
            <Button
              variant="icon"
              aria-label={t("notifications")}
              aria-expanded={panel === "notifications"}
              onClick={() => togglePanel("notifications")}
            >
              <Bell className="h-4 w-4" />
              <span className="topbar-bell-dot" aria-hidden />
            </Button>
            {panel === "notifications" && (
              <div className="popover end-0 w-72">
                <p className="px-2 py-1 text-sm font-semibold">{t("notifications")}</p>
                <p className="px-2 pb-2 text-sm text-brand-muted">{t("noNotifications")}</p>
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
              <span className="hidden max-w-[12rem] truncate text-sm font-semibold text-brand-text xl:inline">{user?.name ?? t("signedIn")}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-brand-muted sm:inline" aria-hidden />
            </button>
            {panel === "user" && (
              <div className="popover end-0 w-64" role="menu">
                <p className="px-2 pt-1 text-sm font-semibold">{user?.name}</p>
                <p className="px-2 text-xs text-brand-muted">{user?.email}</p>
                <p className="px-2 pb-2 text-xs text-brand-muted">{user?.role === "admin" ? t("administratorRole") : user?.role === "staff" ? t("staffRole") : (user?.role_label ?? user?.role)}</p>
                <Link href="/settings" className="menu-item" role="menuitem" onClick={() => setPanel(null)}>
                  {t("settings")}
                </Link>
                <Link href="/settings#change-password" className="menu-item" role="menuitem" onClick={() => setPanel(null)}>
                  {t("changePassword")}
                </Link>
                {user?.role === "admin" && (
                  <Link href="/administration" className="menu-item" role="menuitem" onClick={() => setPanel(null)}>
                    {t("administration")}
                  </Link>
                )}
                <button
                  type="button"
                  className="menu-item w-full text-start"
                  role="menuitem"
                  onClick={() => {
                    setPanel(null);
                    router.post("/logout");
                  }}
                >
                  {t("signOut")}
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
            groups={groups}
            firstHit={firstHit}
            searching={searching}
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
  groups,
  firstHit,
  searching,
  resultsId,
  open,
  onQuery,
  onOpenResult,
  onClose,
  autoFocus,
}: {
  query: string;
  groups: SearchGroup[];
  firstHit: SearchHit | null;
  searching: boolean;
  resultsId: string;
  open: boolean;
  onQuery: (value: string) => void;
  onOpenResult: (entry: SearchHit) => void;
  onClose: () => void;
  autoFocus?: boolean;
}) {
  const empty = groups.length === 0 && !searching;

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden />
      <Input
        value={query}
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder={t("searchEverything")}
        aria-label={t("search")}
        aria-expanded={open}
        aria-controls={resultsId}
        role="combobox"
        className="input-search search-input-field"
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onQuery("");
            onClose();
            event.currentTarget.blur();
          }
          if (event.key === "Enter" && firstHit) {
            event.preventDefault();
            onOpenResult(firstHit);
          }
        }}
      />
      <kbd className="pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-brand-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-brand-muted lg:inline">
        Ctrl+K
      </kbd>
      {open && (
        <div id={resultsId} role="listbox" className="popover inset-x-0 max-h-72 overflow-y-auto p-1">
          {searching && groups.length === 0 ? (
            <p className="px-3 py-2 text-sm text-brand-muted">{t("searching")}</p>
          ) : empty ? (
            <p className="px-3 py-2 text-sm text-brand-muted">{t("nothingFound")}</p>
          ) : (
            groups.map((group) => (
              <div key={group.type}>
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{group.label}</p>
                {group.items.map((entry) => (
                  <button
                    key={`${group.type}-${entry.id}-${entry.href}`}
                    type="button"
                    role="option"
                    className="menu-item justify-between"
                    onClick={() => onOpenResult(entry)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{entry.label}</span>
                      {entry.detail ? <span className="block truncate text-xs text-brand-muted">{entry.detail}</span> : null}
                    </span>
                    {entry.amount !== null ? (
                      <span className={`shrink-0 text-sm tabular-nums ${entry.tone === "receive" ? "text-emerald-700" : entry.tone === "pay" ? "text-red-700" : "text-brand-muted"}`}>
                        {formatPkr(Math.abs(entry.amount))}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
