"use client";

import { Input } from "./controls";
import { OutlineButton } from "./Button";

export type DateRange = {
  from: string;
  to: string;
};

type DateRangeFilterProps = {
  value: DateRange;
  onChange: (value: DateRange) => void;
  fromLabel?: string;
  toLabel?: string;
  className?: string;
};

export function DateRangeFilter({
  value,
  onChange,
  fromLabel = "From date",
  toLabel = "To date",
  className,
}: DateRangeFilterProps) {
  const clearable = Boolean(value.from || value.to);
  return (
    <div className={className ? `date-range ${className}` : "date-range"}>
      <label className="filter-control">
        <span className="sr-only">{fromLabel}</span>
        <Input
          type="date"
          value={value.from}
          aria-label={fromLabel}
          onChange={(event) => onChange({ ...value, from: event.target.value })}
        />
      </label>
      <span className="text-xs text-brand-muted" aria-hidden>
        to
      </span>
      <label className="filter-control">
        <span className="sr-only">{toLabel}</span>
        <Input
          type="date"
          value={value.to}
          aria-label={toLabel}
          min={value.from || undefined}
          onChange={(event) => onChange({ ...value, to: event.target.value })}
        />
      </label>
      {clearable ? (
        <OutlineButton
          size="sm"
          onClick={() => onChange({ from: "", to: "" })}
          aria-label="Clear date range"
        >
          Clear dates
        </OutlineButton>
      ) : null}
    </div>
  );
}
