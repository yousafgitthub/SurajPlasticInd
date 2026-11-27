"use client";

import { Printer } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DateRangeFilter, FilterBar, OutlineButton, type DateRange } from "@/components/ui";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { useFactoryStore } from "@/store/FactoryStore";

type ReportShellProps = {
  title: string;
  description: string;
  breadcrumbs?: Crumb[];
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  filters?: React.ReactNode;
  summaries?: React.ReactNode;
  children: React.ReactNode;
  showDateRange?: boolean;
  limitedNote?: string;
};

export function ReportShell({
  title,
  description,
  breadcrumbs,
  range,
  onRangeChange,
  filters,
  summaries,
  children,
  showDateRange = true,
  limitedNote,
}: ReportShellProps) {
  const { persistenceNote, ready } = useFactoryStore();

  return (
    <ListingPage
      title={title}
      description={`${description} ${persistenceNote}`}
      breadcrumbs={breadcrumbs ?? [{ label: "Reports", href: "/reports" }, { label: title }]}
      actions={
        <OutlineButton type="button" onClick={() => window.print()} disabled={!ready}>
          <Printer className="h-4 w-4" aria-hidden />
          Print
        </OutlineButton>
      }
      summaries={summaries}
      filters={
        <FilterBar>
          {showDateRange ? <DateRangeFilter value={range} onChange={onRangeChange} /> : null}
          {filters}
        </FilterBar>
      }
    >
      {limitedNote ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {limitedNote}
        </div>
      ) : null}
      <div className="report-print-area space-y-4">{children}</div>
    </ListingPage>
  );
}

export function ReportSection({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-brand-border bg-white p-4 shadow-card ${className ?? ""}`}>
      <h2 className="mb-3 text-sm font-semibold text-brand-text">{title}</h2>
      {children}
    </section>
  );
}
