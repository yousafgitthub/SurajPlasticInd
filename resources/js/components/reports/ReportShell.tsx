"use client";

import { Download, FileText, Printer } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DateRangeFilter, FilterBar, LoadingState, OutlineButton, type DateRange } from "@/components/ui";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { downloadReportCsv, downloadReportExcel, downloadReportPdf, type ReportExportPayload } from "@/lib/reportDownload";
import { t } from "@/lib/labels";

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
  exportPayload?: ReportExportPayload | null;
  /** Additional CSV/PDF downloads (e.g. customer vs supplier khata). */
  extraExports?: { label: string; payload: ReportExportPayload }[];
  dataReady?: boolean;
  sourceNote?: string;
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
  exportPayload,
  extraExports,
  dataReady,
  sourceNote,
}: ReportShellProps) {
  const ready = dataReady ?? true;

  return (
    <ListingPage
      title={title}
      description={`${description} ${sourceNote ?? t("figuresPostedLegacy")}`}
      breadcrumbs={breadcrumbs ?? [{ label: t("reports"), href: "/reports" }, { label: title }]}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {exportPayload ? (
            <>
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportExcel(exportPayload)}
                title={t("downloadExcel")}
              >
                <Download className="h-4 w-4" aria-hidden />
                {t("excel")}
              </OutlineButton>
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportCsv(exportPayload)}
                title={t("downloadCsv")}
              >
                <Download className="h-4 w-4" aria-hidden />
                {t("csv")}
              </OutlineButton>
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportPdf({ ...exportPayload, range })}
                title={t("downloadPdf")}
              >
                <FileText className="h-4 w-4" aria-hidden />
                {t("pdf")}
              </OutlineButton>
            </>
          ) : null}
          {extraExports?.map((item) => (
            <span key={item.label} className="flex flex-wrap items-center gap-1">
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportExcel(item.payload)}
                title={`${item.label} ${t("excel")}`}
              >
                <Download className="h-4 w-4" aria-hidden />
                {t("excel")} ({item.label})
              </OutlineButton>
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportCsv(item.payload)}
                title={`${item.label} ${t("csv")}`}
              >
                <Download className="h-4 w-4" aria-hidden />
                {t("csv")} ({item.label})
              </OutlineButton>
              <OutlineButton
                type="button"
                disabled={!ready}
                onClick={() => downloadReportPdf({ ...item.payload, range })}
                title={`${item.label} ${t("pdf")}`}
              >
                <FileText className="h-4 w-4" aria-hidden />
                {t("pdf")} ({item.label})
              </OutlineButton>
            </span>
          ))}
          <OutlineButton type="button" onClick={() => window.print()} disabled={!ready}>
            <Printer className="h-4 w-4" aria-hidden />
            {t("print")}
          </OutlineButton>
        </div>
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
      <div className="report-print-area space-y-4">
        {ready ? children : <LoadingState rows={5} label={t("loadingReport")} />}
      </div>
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
