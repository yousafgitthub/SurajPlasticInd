import { PageHeader } from "@/components/shell/PageHeader";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { ListExcelButton } from "@/components/ui/ListExcelButton";
import { PhoneFilters } from "@/components/ui/PhoneFilters";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";
import type { ReportExportPayload } from "@/lib/reportDownload";

type ListingPageProps = {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
  filters?: React.ReactNode;
  summaries?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  exportPayload?: ReportExportPayload | null;
};

export function ListingPage({
  title,
  description,
  breadcrumbs,
  actions,
  filters,
  summaries,
  children,
  footer,
  className,
  exportPayload,
}: ListingPageProps) {
  const headerActions =
    exportPayload || actions ? (
      <>
        {exportPayload ? <ListExcelButton payload={exportPayload} /> : null}
        {actions}
      </>
    ) : undefined;

  return (
    <div className={cx("w-full", className)}>
      <PageHeader title={title} description={description} breadcrumbs={breadcrumbs} actions={headerActions} />
      {exportPayload ? (
        <p className="mb-3 text-xs text-brand-muted">{t("excelHint")}</p>
      ) : null}
      {summaries ? (
        <div className="summary-grid mb-4 grid grid-cols-2 items-stretch gap-2 sm:gap-3">{summaries}</div>
      ) : null}
      {filters ? (
        <div className="listing-toolbar mb-4">
          <PhoneFilters>{filters}</PhoneFilters>
        </div>
      ) : null}
      <div className="listing-surface">{children}</div>
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
