/**
 * Design-reference sample for the dashboard.
 *
 * There is no stock, production, ledger, or activity API in this project.
 * Nothing in this file is a live factory total. The page must say so.
 *
 * Stock KPIs are separate sample totals. They are not added together.
 * Production lines are not derived from the stock cards.
 * Hall bars are bag-production samples, not the dana output lines.
 * Payable and receivable are sample ledger totals, not a sum of the activity list.
 *
 * The reference prints good output as 820 KG, while Washing Dana (White) 300,
 * Washing Dana (Colorful) 400 and Self-Waste Dana 100 add to 800 KG.
 * The 20 KG gap is unaccounted. It is not added to scrap.
 * 300 + 400 + 100 + 180 + 20 = 1,000 KG input.
 * The 82% mark on the reference is 820 / 1,000 from that sheet.
 * It is not a factory efficiency rule.
 */

export type StockTone = "emerald" | "blue" | "purple" | "orange";

export type StockKpi = {
  id: string;
  label: string;
  kg: number;
  /** Printed day-over-day note from the design sheet. Not calculated from history. */
  sampleDeltaKg: number;
  tone: StockTone;
};

export type OutputRole = "good" | "scrap" | "unaccounted";

export type OutputLine = {
  id: string;
  label: string;
  kg: number;
  role: OutputRole;
  color: string;
};

export type ProductionSample = {
  inputKg: number;
  /** Figure printed in the reference. The listed good lines add to 800, not 820. */
  printedGoodOutputKg: number;
  lines: OutputLine[];
};

export type HallSample = {
  hall: string;
  bagKg: number;
  wasteKg: number;
};

export type ActivitySample = {
  id: string;
  title: string;
  detail: string;
  when: string;
  href: string;
  tone: "blue" | "green" | "purple" | "orange";
};

export type BalanceSample = {
  id: string;
  label: string;
  amountPkr: number;
  countLabel: string;
  href: string;
  tone: "payable" | "receivable";
};

export type DashboardSample = {
  kpis: StockKpi[];
  productionByPeriod: Record<string, ProductionSample | null>;
  hallsByPeriod: Record<string, HallSample[] | null>;
  balances: BalanceSample[];
  activity: ActivitySample[];
};

export const productionPeriods = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "week", label: "This week" },
] as const;

export const hallPeriods = [
  { id: "month", label: "This month" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
] as const;

const todayProduction: ProductionSample = {
  inputKg: 1000,
  printedGoodOutputKg: 820,
  lines: [
    { id: "white", label: "Washing Dana (White)", kg: 300, role: "good", color: "#22b8cf" },
    { id: "colorful", label: "Washing Dana (Colorful)", kg: 400, role: "good", color: "#3b82f6" },
    { id: "self-waste", label: "Self-Waste Dana", kg: 100, role: "good", color: "#f97316" },
    { id: "scrap", label: "Scrap / Waste", kg: 180, role: "scrap", color: "#94a3b8" },
    { id: "unaccounted", label: "Unaccounted", kg: 20, role: "unaccounted", color: "#e2e8f0" },
  ],
};

const monthHalls: HallSample[] = [
  { hall: "Hall A", bagKg: 1200, wasteKg: 120 },
  { hall: "Hall B", bagKg: 950, wasteKg: 90 },
  { hall: "Hall C", bagKg: 870, wasteKg: 80 },
  { hall: "General", bagKg: 420, wasteKg: 50 },
];

export const dashboardSample: DashboardSample = {
  kpis: [
    { id: "raw", label: "Raw Plastic Stock", kg: 8450, sampleDeltaKg: 200, tone: "emerald" },
    { id: "dana", label: "Dana Stock", kg: 5620, sampleDeltaKg: 150, tone: "blue" },
    { id: "bags", label: "Finished Bag Stock", kg: 2800, sampleDeltaKg: 120, tone: "purple" },
    { id: "waste", label: "Waste Stock", kg: 640, sampleDeltaKg: -40, tone: "orange" },
  ],
  productionByPeriod: {
    today: todayProduction,
    yesterday: null,
    week: null,
  },
  hallsByPeriod: {
    month: monthHalls,
    today: null,
    week: null,
  },
  balances: [
    {
      id: "payable",
      label: "Supplier Payable",
      amountPkr: 450000,
      countLabel: "from 3 suppliers",
      href: "/purchases",
      tone: "payable",
    },
    {
      id: "receivable",
      label: "Customer Receivable",
      amountPkr: 280000,
      countLabel: "from 5 customers",
      href: "/sales/invoices",
      tone: "receivable",
    },
  ],
  activity: [
    {
      id: "receive",
      title: "Plastic received from Gul",
      detail: "600 KG",
      when: "27 Nov, 09:20 AM",
      href: "/raw-material/receiving",
      tone: "blue",
    },
    {
      id: "dana",
      title: "Dana production completed",
      detail: "820 KG",
      when: "27 Nov, 11:15 AM",
      href: "/dana/production",
      tone: "green",
    },
    {
      id: "bags",
      title: "Bag production — Abha",
      detail: "95 KG",
      when: "27 Nov, 12:30 PM",
      href: "/bags/production",
      tone: "purple",
    },
    {
      id: "expense",
      title: "Electricity expense",
      detail: "Rs. 25,000",
      when: "27 Nov, 01:00 PM",
      href: "/people/expenses",
      tone: "orange",
    },
  ],
};

export const quickActions = [
  { label: "Receive Plastic", href: "/raw-material/receiving", icon: "receive" },
  { label: "Sort Plastic", href: "/raw-material/sorting", icon: "sort" },
  { label: "Dana Production", href: "/dana/production", icon: "dana" },
  { label: "Bag Production", href: "/bags/production", icon: "bags" },
  { label: "Record Waste", href: "/waste/register", icon: "waste" },
  { label: "Add Expense", href: "/people/expenses", icon: "expense" },
] as const;

export function listedGoodKg(production: ProductionSample) {
  return production.lines.filter((line) => line.role === "good").reduce((sum, line) => sum + line.kg, 0);
}

export function lineKg(production: ProductionSample, role: OutputRole) {
  return production.lines.filter((line) => line.role === role).reduce((sum, line) => sum + line.kg, 0);
}

export type DashboardMode = "ready" | "empty" | "error";

export async function loadDashboard(mode: DashboardMode): Promise<DashboardSample | null> {
  await new Promise((resolve) => setTimeout(resolve, 280));
  if (mode === "error") {
    throw new Error("The dashboard could not be loaded.");
  }
  if (mode === "empty") return null;
  return dashboardSample;
}
