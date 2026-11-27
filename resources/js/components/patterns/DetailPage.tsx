import { PageHeader } from "@/components/shell/PageHeader";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { cx } from "@/lib/cx";

type DetailPageProps = {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function DetailPage({
  title,
  description,
  breadcrumbs,
  actions,
  meta,
  children,
  className,
}: DetailPageProps) {
  return (
    <div className={cx("w-full max-w-5xl space-y-4", className)}>
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={actions}
        meta={meta}
      />
      {children}
    </div>
  );
}
