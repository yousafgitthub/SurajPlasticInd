import { Breadcrumb, type Crumb } from "@/components/ui/Breadcrumb";
import { cx } from "@/lib/cx";

type PageHeaderProps = {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
  showAccent?: boolean;
};

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  meta,
  className,
  showAccent = true,
}: PageHeaderProps) {
  return (
    <header className={cx("mb-5", className)}>
      {breadcrumbs ? <Breadcrumb items={breadcrumbs} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {showAccent ? <div className="page-accent" /> : null}
          {description ? <p className="mt-3 max-w-2xl text-sm text-brand-muted">{description}</p> : null}
          {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
