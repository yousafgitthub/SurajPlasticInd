import { cx } from "@/lib/cx";

type DetailPanelProps = {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function DetailPanel({ title, description, actions, children, className }: DetailPanelProps) {
  return (
    <section className={cx("detail-panel", className)}>
      <header className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="section-title">{title}</h2>
          {description ? <p className="mt-1 text-sm text-brand-muted">{description}</p> : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

type DetailGridProps = {
  items: Array<{ label: string; value: React.ReactNode }>;
  className?: string;
};

export function DetailGrid({ items, className }: DetailGridProps) {
  return (
    <dl className={cx("detail-grid", className)}>
      {items.map((item) => (
        <div key={item.label} className="detail-grid-item">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
