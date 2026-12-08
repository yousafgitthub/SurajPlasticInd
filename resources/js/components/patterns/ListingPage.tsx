import { PageHeader } from "@/components/shell/PageHeader";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { cx } from "@/lib/cx";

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
}: ListingPageProps) {
  return (
    <div className={cx("w-full", className)}>
      <PageHeader title={title} description={description} breadcrumbs={breadcrumbs} actions={actions} />
      {summaries ? (
        <div className="mb-4 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">{summaries}</div>
      ) : null}
      {filters ? <div className="listing-toolbar mb-4">{filters}</div> : null}
      <div className="listing-surface">{children}</div>
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
