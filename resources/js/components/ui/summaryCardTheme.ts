import {
  AlertCircle,
  Banknote,
  BarChart3,
  Boxes,
  ClipboardList,
  Factory,
  Layers,
  Package,
  Receipt,
  Scale,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type SummaryAccent =
  | "slate"
  | "emerald"
  | "blue"
  | "cyan"
  | "indigo"
  | "green"
  | "violet"
  | "rose"
  | "teal"
  | "orange"
  | "amber";

export type SummaryTone = "default" | "emerald" | "blue" | "warning" | "danger";

export const toneToAccent: Record<SummaryTone, SummaryAccent> = {
  default: "slate",
  emerald: "green",
  blue: "slate",
  warning: "orange",
  danger: "rose",
};

const meaningFromAccent: Record<string, SummaryAccent> = {
  slate: "slate",
  emerald: "green",
  green: "green",
  teal: "green",
  orange: "orange",
  amber: "orange",
  warning: "orange",
  rose: "rose",
  danger: "rose",
  blue: "slate",
  cyan: "slate",
  indigo: "slate",
  violet: "slate",
};

export function resolveSummaryAccent(tone: SummaryTone, accent?: string): SummaryAccent {
  if (accent && meaningFromAccent[accent]) {
    return meaningFromAccent[accent];
  }
  return toneToAccent[tone] ?? "slate";
}

/** Label-aware default icon when callers do not pass one. */
export function inferSummaryIcon(label: string): LucideIcon {
  const text = label.toLowerCase();

  if (text.includes("outstanding") || text.includes("remaining") || text.includes("payable")) {
    return AlertCircle;
  }
  if (text.includes("receivable") || text.includes("customer")) {
    return TrendingUp;
  }
  if (text.includes("paid") || text.includes("receipt") || text.includes("payroll paid")) {
    return Banknote;
  }
  if (text.includes("expense")) {
    return Receipt;
  }
  if (text.includes("sales") || text.includes("revenue") || text.includes("invoice")) {
    return TrendingUp;
  }
  if (text.includes("purchase") || text.includes("supplier")) {
    return ShoppingCart;
  }
  if (text.includes("waste") || text.includes("scrap")) {
    return Factory;
  }
  if (text.includes("finished") || text.includes("bag")) {
    return Package;
  }
  if (text.includes("dana") || text.includes("manufactured")) {
    return Layers;
  }
  if (text.includes("raw") || text.includes("plastic") || text.includes("sorted")) {
    return Truck;
  }
  if (text.includes("party") || text.includes("people") || text.includes("operator") || text.includes("worker")) {
    return Users;
  }
  if (text.includes("payroll") || text.includes("theka") || text.includes("wage")) {
    return Wallet;
  }
  if (text.includes("stock") || text.includes("available") || text.includes("inventory")) {
    return Boxes;
  }
  if (text.includes("kg") || text.includes("consumed") || text.includes("produced") || text.includes("input")) {
    return Scale;
  }
  if (text.includes("posted") || text.includes("count") || text.includes("batch") || text.includes("record") || text.includes("entries") || text.includes("runs")) {
    return ClipboardList;
  }
  if (text.includes("amount") || text.includes("total") || text.includes("value")) {
    return BarChart3;
  }

  return BarChart3;
}
