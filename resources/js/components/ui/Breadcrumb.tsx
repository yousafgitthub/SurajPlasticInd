import { Link } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

export type Crumb = {
  label: string;
  href?: string;
};

type BreadcrumbProps = {
  items: Crumb[];
  className?: string;
};

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  if (!items.length) return null;
  return (
    <nav aria-label={t("breadcrumbNav")} className={cx("mb-3", className)}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-brand-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
              {index > 0 ? <ChevronRight className="breadcrumb-sep h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden /> : null}
              {last || !item.href ? (
                <span aria-current={last ? "page" : undefined} className={cx(last && "font-semibold text-brand-text")}>
                  {item.label}
                </span>
              ) : (
                <Link href={item.href} className="rounded-sm hover:text-brand-text hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-emerald">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
