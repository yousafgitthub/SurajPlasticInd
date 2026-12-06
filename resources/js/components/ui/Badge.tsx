import { cx } from "@/lib/cx";

export type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "info";

type BadgeProps = {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
};

export function Badge({ children, variant = "neutral", className }: BadgeProps) {
  return <span className={cx("badge", `badge-${variant}`, className)}>{children}</span>;
}

const statusMap: Record<string, BadgeVariant> = {
  draft: "neutral",
  posted: "success",
  completed: "success",
  active: "success",
  paid: "success",
  invoiced: "success",
  fulfilled: "success",
  pending: "warning",
  partial: "warning",
  unpaid: "warning",
  open: "warning",
  overdue: "danger",
  cancelled: "danger",
  void: "danger",
  inactive: "neutral",
};

type StatusBadgeProps = {
  status: string;
  label?: string;
  className?: string;
};

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const key = status.trim().toLowerCase();
  const variant = statusMap[key] ?? "neutral";
  return (
    <Badge variant={variant} className={className}>
      {label ?? status}
    </Badge>
  );
}
