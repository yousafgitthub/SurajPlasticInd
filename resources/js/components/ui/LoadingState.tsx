import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

type LoadingStateProps = {
  label?: string;
  rows?: number;
  className?: string;
};

export function LoadingState({ label, rows = 4, className }: LoadingStateProps) {
  const text = label ?? t("loading");
  return (
    <div className={cx("space-y-3", className)} aria-busy="true" aria-label={text}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-11 w-full rounded-xl" />
      ))}
    </div>
  );
}

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return <div className={cx("skeleton", className)} aria-hidden />;
}
