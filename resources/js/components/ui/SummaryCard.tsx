import { useLayoutEffect, useRef, useState } from "react";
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
  const meaningClass =
    resolvedAccent === "green" || resolvedAccent === "emerald"
      ? "green"
      : resolvedAccent === "orange" || resolvedAccent === "amber"
        ? "orange"
        : resolvedAccent === "rose"
          ? "rose"
          : "slate";
  const Icon = icon ?? inferSummaryIcon(label);
  const cardRef = useRef<HTMLElement>(null);
  const valueRef = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const valueNode = valueRef.current;
    if (!card || !valueNode) return;

    const update = () => {
      const phone = window.matchMedia("(max-width: 639px)").matches;
      setWide(phone && valueNode.scrollWidth > valueNode.clientWidth + 1);
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [value]);

  return (
    <article
      ref={cardRef}
      className={cx("summary-card", `summary-card--${meaningClass}`, wide && "summary-card--wide", className)}
    >
      <div className="summary-card-top">
        <p className="summary-card-label">{label}</p>
        <span className="summary-card-icon" aria-hidden>
          <Icon strokeWidth={1.75} />
        </span>
      </div>
      <div ref={valueRef} className="summary-card-value">
        {value}
      </div>
      {hint ? <p className="summary-card-hint">{hint}</p> : null}
    </article>
  );
}
