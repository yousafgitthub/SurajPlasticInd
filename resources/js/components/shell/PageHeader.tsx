import { Head } from "@inertiajs/react";
import { Breadcrumb, type Crumb } from "@/components/ui/Breadcrumb";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

type PageHeaderProps = {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
  showAccent?: boolean;
};

function withHome(title: string, breadcrumbs?: Crumb[]): Crumb[] {
  const items = breadcrumbs?.length ? [...breadcrumbs] : [{ label: title }];
  if (items[0]?.href === "/" || items[0]?.label === "Home" || items[0]?.label === t("home")) {
    return items.map((item, index) => (index === 0 && item.href === "/" ? { ...item, label: t("home") } : item));
  }
  return [{ label: t("home"), href: "/" }, ...items];
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  meta,
  className,
  showAccent = true,
}: PageHeaderProps) {
  const crumbs = withHome(title, breadcrumbs);

  return (
    <header className={cx("mb-5", className)}>
      <Head title={title} />
      <Breadcrumb items={crumbs} />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-[16rem] flex-1">
          <h1 className="page-title">{title}</h1>
          {showAccent ? <div className="page-accent" /> : null}
          {description ? <p className="mt-3 max-w-2xl text-sm text-brand-muted">{description}</p> : null}
          {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions ? <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
