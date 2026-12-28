import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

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
  confirmed: "success",
  completed: "success",
  active: "success",
  paid: "success",
  invoiced: "success",
  fulfilled: "success",
  closed: "success",
  pending: "warning",
  partial: "warning",
  "part paid": "warning",
  "partially paid": "warning",
  unpaid: "danger",
  open: "warning",
  overdue: "danger",
  cancelled: "danger",
  void: "danger",
  inactive: "neutral",
};

const statusLabelMap: Record<string, string> = {
  draft: "Draft",
  posted: "Confirmed",
  confirmed: "Confirmed",
  completed: "Completed",
  active: "Active",
  paid: "Paid",
  partial: "Part paid",
  "part paid": "Part paid",
  "partially paid": "Part paid",
  unpaid: "Unpaid",
  cancelled: "Cancelled",
  void: "Cancelled",
  invoiced: "Fully invoiced",
  fulfilled: "Fully invoiced",
  pending: "Pending",
  "partially invoiced": "Partially invoiced",
  "fully invoiced": "Fully invoiced",
  inactive: "Inactive",
  open: "Open",
  closed: "Closed",
  overdue: "Overdue",
};

function normalizeKey(value: string) {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ");
}

export function statusLabel(status: string, label?: string) {
  if (label) {
    const fromLabel = statusLabelMap[normalizeKey(label)];
    if (!fromLabel) return label;
  }
  const mapped = statusLabelMap[normalizeKey(label || status)] ?? statusLabelMap[normalizeKey(status)];
  if (mapped === "Confirmed") return t("confirmed");
  if (mapped === "Part paid") return t("partPaid");
  if (mapped === "Paid") return t("paid");
  if (mapped === "Unpaid") return t("unpaid");
  if (mapped === "Cancelled") return t("cancelled");
  if (mapped === "Draft") return t("draft");
  if (mapped === "Pending") return t("pending");
  if (mapped === "Partially invoiced") return t("partiallyInvoiced");
  if (mapped === "Fully invoiced") return t("fullyInvoiced");
  if (mapped === "Completed") return t("completed");
  if (mapped === "Active") return t("active");
  if (mapped === "Inactive") return t("inactive");
  if (mapped === "Open") return t("open");
  if (mapped === "Closed") return t("closed");
  if (mapped === "Overdue") return t("overdue");
  if (mapped) return mapped;
  return label ?? status;
}

type StatusBadgeProps = {
  status: string;
  label?: string;
  className?: string;
};

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const key = normalizeKey(label || status);
  const variant = statusMap[key] ?? statusMap[normalizeKey(status)] ?? "neutral";
  return (
    <Badge variant={variant} className={className}>
      {statusLabel(status, label)}
    </Badge>
  );
}
