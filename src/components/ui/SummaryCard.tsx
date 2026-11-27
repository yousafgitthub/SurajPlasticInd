import { cx } from "@/lib/cx";

type SummaryCardProps = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "default" | "emerald" | "blue" | "warning" | "danger";
  className?: string;
};

const toneClass: Record<NonNullable<SummaryCardProps["tone"]>, string> = {
  default: "summary-card",
  emerald: "summary-card summary-card-emerald",
  blue: "summary-card summary-card-blue",
  warning: "summary-card summary-card-warning",
  danger: "summary-card summary-card-danger",
};

export function SummaryCard({ label, value, hint, tone = "default", className }: SummaryCardProps) {
  return (
    <article className={cx(toneClass[tone], className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-brand-muted">{label}</p>
      <p className="mt-1 text-xl font-bold tracking-tight text-brand-text">{value}</p>
      {hint ? <p className="mt-1 text-xs text-brand-muted">{hint}</p> : null}
    </article>
  );
}
