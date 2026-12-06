import { cx } from "@/lib/cx";

type FilterBarProps = {
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

export function FilterBar({ children, actions, className }: FilterBarProps) {
  return (
    <div className={cx("filter-bar", className)}>
      <div className="filter-bar-controls">{children}</div>
      {actions ? <div className="filter-bar-actions">{actions}</div> : null}
    </div>
  );
}

type FilterSelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
};

export function FilterSelect({ label, id, children, className, ...props }: FilterSelectProps) {
  const selectId = id ?? `filter-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <label className="filter-control" htmlFor={selectId}>
      <span className="filter-control-label">{label}</span>
      <select id={selectId} className={cx("select", className)} aria-label={label} {...props}>
        {children}
      </select>
    </label>
  );
}
