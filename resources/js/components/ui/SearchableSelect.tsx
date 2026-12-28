"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Plus, Search } from "lucide-react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";
import { EmptyState } from "./EmptyState";
import { Input } from "./controls";

export type SearchableOption = {
  value: string;
  label: string;
  disabled?: boolean;
  hint?: string;
  colorCode?: string | null;
};

type SearchableSelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  noMatchTitle?: string;
  addOption?: { label: string; onClick: () => void };
  disabled?: boolean;
  className?: string;
  truncateSelection?: boolean;
  "aria-invalid"?: boolean;
};

const SEARCH_AFTER = 5;

function ColorSwatch({ code }: { code: string }) {
  return (
    <span
      className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-brand-border"
      style={{ backgroundColor: code }}
      aria-hidden
    />
  );
}

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = t("selectEllipsis"),
  emptyTitle = t("noOptions"),
  emptyDescription = t("noMasterRecords"),
  noMatchTitle = t("noMatches"),
  addOption,
  disabled,
  className,
  truncateSelection = true,
  "aria-invalid": ariaInvalid,
}: SearchableSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const searchable = options.length > SEARCH_AFTER;
  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    if (!searchable) return options;
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query, searchable]);

  const showEmptyList = options.length === 0;
  const showNoMatches = options.length > 0 && filtered.length === 0;

  function placeMenu() {
    const trigger = buttonRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = menuRef.current?.offsetHeight ?? (searchable ? 280 : Math.min(options.length, 5) * 40 + 12);
    const gap = 4;
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const openUp = spaceBelow < Math.min(estimatedHeight, 240) && rect.top > spaceBelow;
    const width = Math.max(rect.width, 160);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    const top = openUp ? Math.max(8, rect.top - estimatedHeight - gap) : rect.bottom + gap;

    setMenuStyle((current) => {
      const next = {
        position: "fixed" as const,
        top,
        left,
        width,
        zIndex: 80,
      };
      if (
        current.top === next.top &&
        current.left === next.left &&
        current.width === next.width
      ) {
        return current;
      }
      return next;
    });
  }

  useLayoutEffect(() => {
    if (!open) return;
    placeMenu();
    const onReposition = () => placeMenu();
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, searchable, options.length]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => searchRef.current?.focus());
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
      setQuery("");
    };
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function closeMenu() {
    setOpen(false);
    setQuery("");
  }

  const menu = (
    <div
      ref={menuRef}
      className={cx("searchable-menu rounded-card border border-brand-border bg-white shadow-pop", searchable ? "p-2" : "p-1")}
      style={menuStyle}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {searchable ? (
        <div className="search-input relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden />
          <Input
            ref={searchRef}
            type="search"
            autoComplete="off"
            value={query}
            placeholder={t("searchEllipsis")}
            aria-label={t("searchOptions")}
            className="search-input-field"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      ) : null}
      <ul className={cx(searchable ? "mt-2 max-h-56 overflow-y-auto" : undefined)} role="listbox">
        {showEmptyList ? (
          <li className="px-2 py-3">
            <EmptyState title={emptyTitle} description={emptyDescription} />
          </li>
        ) : showNoMatches ? (
          <li className="px-3 py-2 text-sm text-brand-muted">{noMatchTitle}</li>
        ) : (
          filtered.map((option) => (
            <li key={option.value} role="option" aria-selected={option.value === value}>
              <button
                type="button"
                disabled={option.disabled}
                className={cx(
                  "searchable-option flex w-full items-center gap-2 rounded-btn px-3 py-2 text-start text-sm hover:bg-brand-emerald/10",
                  option.value === value && "bg-brand-emerald/15 font-medium",
                  option.disabled && "cursor-not-allowed opacity-50",
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (option.disabled) return;
                  onChange(option.value);
                  closeMenu();
                }}
              >
                {option.colorCode ? <ColorSwatch code={option.colorCode} /> : null}
                <span>
                  {option.label}
                  {option.hint ? <span className="ms-1 text-xs text-brand-muted">({option.hint})</span> : null}
                </span>
              </button>
            </li>
          ))
        )}
        {addOption ? (
          <li className="mt-1 border-t border-brand-border pt-1">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-btn px-3 py-2 text-start text-sm font-medium text-brand-emerald hover:bg-brand-emerald/10"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                closeMenu();
                addOption.onClick();
              }}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden />
              {addOption.label}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );

  return (
    <div ref={rootRef} className={cx("searchable-select relative", className)}>
      <button
        id={id}
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        className={cx(
          "select flex w-full justify-between text-start",
          truncateSelection ? "items-center" : "items-start gap-2 py-2",
          ariaInvalid && "input-invalid",
        )}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
          setQuery("");
        }}
      >
        <span className={cx("flex min-w-0 items-center gap-2", selected ? "text-brand-text" : "text-brand-muted")}>
          {selected?.colorCode ? <ColorSwatch code={selected.colorCode} /> : null}
          <span className={truncateSelection ? "truncate" : "whitespace-normal break-words text-start"}>
            {selected ? `${selected.label}${selected.hint ? ` (${selected.hint})` : ""}` : placeholder}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-brand-muted" aria-hidden />
      </button>

      {open && typeof document !== "undefined" ? createPortal(menu, document.body) : null}
    </div>
  );
}
