"use client";

import { formatKg, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";

export type ChartSlice = {
  id: string;
  label: string;
  value: number;
  color: string;
};

const PALETTE = ["#0d9488", "#2563eb", "#f97316", "#16a34a", "#1e4668", "#dc2626", "#7c3aed", "#0891b2"];

export function withPalette(rows: Array<{ id: string; label: string; value: number }>): ChartSlice[] {
  return rows.map((row, index) => ({
    ...row,
    color: PALETTE[index % PALETTE.length],
  }));
}

export function ReportDonut({
  slices,
  centerLabel,
  centerValue,
  unit = "KG",
}: {
  slices: ChartSlice[];
  centerLabel: string;
  centerValue: string;
  unit?: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) {
    return <p className="text-sm text-brand-muted">{t("noChartData")}</p>;
  }
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label={`${centerLabel} ${centerValue}`}>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#eef2f6" strokeWidth="16" />
        {slices.map((slice) => {
          const length = (slice.value / total) * circumference;
          const dash = `${Math.max(length - 1.5, 0)} ${circumference}`;
          const circle = (
            <circle
              key={slice.id}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth="16"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += length;
          return circle;
        })}
        <text x="70" y="66" textAnchor="middle" className="fill-brand-text" fontSize="14" fontWeight="700">
          {centerValue}
        </text>
        <text x="70" y="84" textAnchor="middle" className="fill-brand-muted" fontSize="9">
          {centerLabel}
        </text>
      </svg>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.id} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-brand-text">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: slice.color }} />
              <span className="truncate">{slice.label}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {unit === "PKR" ? formatRs(slice.value) : `${formatKg(slice.value)} ${unit === "KG" ? t("kg") : unit}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportBars({
  rows,
  unit = "KG",
}: {
  rows: ChartSlice[];
  unit?: "KG" | "PKR";
}) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  if (!rows.length || max <= 0) {
    return <p className="text-sm text-brand-muted">{t("noChartData")}</p>;
  }
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const width = Math.max((row.value / max) * 100, 2);
        return (
          <li key={row.id}>
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-brand-text">{row.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-brand-text">
                {unit === "PKR" ? formatRs(row.value) : `${formatKg(row.value)} ${t("kg")}`}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${width}%`, background: row.color }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
