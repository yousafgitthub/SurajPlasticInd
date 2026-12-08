import { cx } from "@/lib/cx";
import {
  inferSummaryIcon,
  resolveSummaryAccent,
  type SummaryAccent,
  type SummaryTone,
} from "@/components/ui/summaryCardTheme";
import type { LucideIcon } from "lucide-react";

type SummaryCardProps = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: SummaryTone;
  accent?: SummaryAccent;
  icon?: LucideIcon;
  className?: string;
};

export function SummaryCard({
  label,
  value,
  hint,
  tone = "default",
  accent,
  icon,
  className,
}: SummaryCardProps) {
  const resolvedAccent = resolveSummaryAccent(tone, accent);
  const Icon = icon ?? inferSummaryIcon(label);

  return (
    <article className={cx("summary-card", `summary-card--${resolvedAccent}`, className)}>
      <div className="summary-card-top">
        <div className="summary-card-main">
          <p className="summary-card-label">{label}</p>
          <div className="summary-card-value">{value}</div>
        </div>
        <span className="summary-card-icon" aria-hidden>
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
      </div>
      {hint ? <p className="summary-card-hint">{hint}</p> : null}
    </article>
  );
}