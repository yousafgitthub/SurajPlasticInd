import { cx } from "@/lib/cx";

type FormSectionProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  /** stack = full-width single column (line tables, wide sections); grid = 2-col fields (default) */
  layout?: "grid" | "stack";
};

export function FormSection({ title, description, children, actions, className, layout = "grid" }: FormSectionProps) {
  return (
    <section className={cx("form-section", className)}>
      <header className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="section-title">{title}</h2>
          {description ? <p className="mt-1 text-sm text-brand-muted">{description}</p> : null}
        </div>
        {actions}
      </header>
      <div className={cx(layout === "stack" ? "flex min-w-0 flex-col gap-3" : "grid min-w-0 gap-4 sm:grid-cols-2")}>{children}</div>
    </section>
  );
}
