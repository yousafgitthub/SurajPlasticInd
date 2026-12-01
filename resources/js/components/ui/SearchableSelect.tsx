"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "@/lib/cx";
import { EmptyState } from "./EmptyState";
import { Input } from "./controls";

export type SearchableOption = {
  value: string;
  label: string;
  disabled?: boolean;
  hint?: string;
};

type SearchableSelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  disabled?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
};

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  emptyTitle = "No options",
  emptyDescription = "Add master records in Administration first.",
  disabled,
  className,
  "aria-invalid": ariaInvalid,
}: SearchableSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  return (
    <div ref={rootRef} className={cx("relative", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        className={cx("select flex w-full items-center justify-between text-left", ariaInvalid && "input-invalid")}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
          setQuery("");
        }}
      >
        <span className={selected ? "text-brand-text" : "text-brand-muted"}>
          {selected ? `${selected.label}${selected.hint ? ` (${selected.hint})` : ""}` : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-brand-muted" aria-hidden />
      </button>

      {open ? (
        <div className="absolute z-40 mt-1 w-full rounded-card border border-brand-border bg-white p-2 shadow-pop">
          <Input
            type="search"
            value={query}
            placeholder="Search…"
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
          />
          <ul className="mt-2 max-h-56 overflow-y-auto" role="listbox">
            {filtered.length === 0 ? (
              <li className="px-2 py-3">
                <EmptyState title={emptyTitle} description={emptyDescription} />
              </li>
            ) : (
              filtered.map((option) => (
                <li key={option.value} role="option" aria-selected={option.value === value}>
                  <button
                    type="button"
                    disabled={option.disabled}
                    className={cx(
                      "w-full rounded-btn px-3 py-2 text-left text-sm hover:bg-brand-emerald/10",
                      option.value === value && "bg-brand-emerald/15 font-medium",
                      option.disabled && "cursor-not-allowed opacity-50",
                    )}
                    onClick={() => {
                      if (option.disabled) return;
                      onChange(option.value);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    {option.label}
                    {option.hint ? <span className="ml-1 text-xs text-brand-muted">({option.hint})</span> : null}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}