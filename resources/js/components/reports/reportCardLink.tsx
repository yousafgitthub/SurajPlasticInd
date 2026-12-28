"use client";

import { Link } from "@inertiajs/react";
import { t } from "@/lib/labels";
import { reportCardDescription, reportCardTitle } from "@/reports/catalog";
import {
  Banknote,
  BarChart3,
  BookOpen,
  Boxes,
  ChartNoAxesCombined,
  Factory,
  Layers,
  Package,
  PackageCheck,
  Recycle,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { ReportCard } from "@/reports/catalog";

type Accent = {
  icon: string;
  iconHover: string;
  edge: string;
  hover: string;
};

export const REPORT_ACCENTS = {
  emerald: {
    icon: "bg-emerald-50 text-[#0b877c]",
    iconHover: "group-hover:bg-emerald-100 group-hover:text-[#06675d]",
    edge: "border-s-emerald-500",
    hover: "hover:border-emerald-300",
  },
  blue: {
    icon: "bg-blue-50 text-blue-700",
    iconHover: "group-hover:bg-blue-100 group-hover:text-blue-800",
    edge: "border-s-blue-500",
    hover: "hover:border-blue-300",
  },
  violet: {
    icon: "bg-violet-50 text-violet-700",
    iconHover: "group-hover:bg-violet-100 group-hover:text-violet-800",
    edge: "border-s-violet-500",
    hover: "hover:border-violet-300",
  },
  teal: {
    icon: "bg-teal-50 text-teal-700",
    iconHover: "group-hover:bg-teal-100 group-hover:text-teal-800",
    edge: "border-s-teal-500",
    hover: "hover:border-teal-300",
  },
  sky: {
    icon: "bg-sky-50 text-sky-700",
    iconHover: "group-hover:bg-sky-100 group-hover:text-sky-800",
    edge: "border-s-sky-500",
    hover: "hover:border-sky-300",
  },
  indigo: {
    icon: "bg-indigo-50 text-indigo-700",
    iconHover: "group-hover:bg-indigo-100 group-hover:text-indigo-800",
    edge: "border-s-indigo-500",
    hover: "hover:border-indigo-300",
  },
  orange: {
    icon: "bg-orange-50 text-orange-700",
    iconHover: "group-hover:bg-orange-100 group-hover:text-orange-800",
    edge: "border-s-orange-500",
    hover: "hover:border-orange-300",
  },
  amber: {
    icon: "bg-amber-50 text-amber-700",
    iconHover: "group-hover:bg-amber-100 group-hover:text-amber-800",
    edge: "border-s-amber-500",
    hover: "hover:border-amber-300",
  },
  cyan: {
    icon: "bg-cyan-50 text-cyan-700",
    iconHover: "group-hover:bg-cyan-100 group-hover:text-cyan-800",
    edge: "border-s-cyan-500",
    hover: "hover:border-cyan-300",
  },
  green: {
    icon: "bg-green-50 text-green-700",
    iconHover: "group-hover:bg-green-100 group-hover:text-green-800",
    edge: "border-s-green-600",
    hover: "hover:border-green-300",
  },
  navy: {
    icon: "bg-[#e8eef4] text-[#0b2942]",
    iconHover: "group-hover:bg-[#dbe4ee] group-hover:text-[#08243a]",
    edge: "border-s-[#0b2942]",
    hover: "hover:border-[#94a8bd]",
  },
  rose: {
    icon: "bg-rose-50 text-rose-700",
    iconHover: "group-hover:bg-rose-100 group-hover:text-rose-800",
    edge: "border-s-rose-500",
    hover: "hover:border-rose-300",
  },
  purple: {
    icon: "bg-purple-50 text-purple-700",
    iconHover: "group-hover:bg-purple-100 group-hover:text-purple-800",
    edge: "border-s-purple-500",
    hover: "hover:border-purple-300",
  },
  slate: {
    icon: "bg-slate-100 text-slate-700",
    iconHover: "group-hover:bg-slate-200 group-hover:text-slate-800",
    edge: "border-s-slate-500",
    hover: "hover:border-slate-300",
  },
} satisfies Record<string, Accent>;

export type ReportAccentName = keyof typeof REPORT_ACCENTS;

export const REPORT_VISUALS: Record<string, { icon: LucideIcon; accent: ReportAccentName }> = {
  "raw-plastic": { icon: Recycle, accent: "emerald" },
  suppliers: { icon: Truck, accent: "blue" },
  "dana-purchase": { icon: Package, accent: "violet" },
  "stock-report": { icon: Boxes, accent: "teal" },
  "dana-stock": { icon: Layers, accent: "sky" },
  waste: { icon: Trash2, accent: "amber" },
  "finished-stock": { icon: PackageCheck, accent: "cyan" },
  "dana-production": { icon: Factory, accent: "indigo" },
  "bag-production": { icon: ShoppingBag, accent: "orange" },
  sales: { icon: ChartNoAxesCombined, accent: "green" },
  "profit-loss": { icon: TrendingUp, accent: "navy" },
  financial: { icon: Wallet, accent: "navy" },
  expenses: { icon: Receipt, accent: "rose" },
  khata: { icon: BookOpen, accent: "purple" },
  payroll: { icon: Banknote, accent: "slate" },
};

export const REPORT_SECTION_VISUALS = {
  Stock: { icon: Warehouse, accent: "teal" as const },
  Production: { icon: Factory, accent: "indigo" as const },
  Financial: { icon: Wallet, accent: "navy" as const },
};

function visualFor(id: string) {
  const visual = REPORT_VISUALS[id] ?? { icon: BarChart3, accent: "slate" as const };
  return { icon: visual.icon, accent: "slate" as const };
}

export function ReportCardLink({ card }: { card: ReportCard }) {
  const visual = visualFor(card.id);
  const Icon = visual.icon;
  const accent = REPORT_ACCENTS[visual.accent];

  return (
    <Link
      href={card.href}
      className={`group flex h-full cursor-pointer flex-col rounded-xl border border-brand-border border-s-[3px] bg-white p-4 shadow-card transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-white hover:shadow-pop focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-emerald ${accent.edge} ${accent.hover}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition duration-200 ${accent.icon} ${accent.iconHover}`}
          aria-hidden
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-brand-text">{reportCardTitle(card)}</p>
          <p className="mt-1 text-sm leading-5 text-brand-muted">{reportCardDescription(card)}</p>
        </div>
      </div>
      {card.limited ? (
        <p className="mt-auto pt-3 text-xs font-medium text-amber-700">{t("wasteStockNotIncluded")}</p>
      ) : null}
    </Link>
  );
}

export function ReportCardSection({
  title,
  cards,
}: {
  title: keyof typeof REPORT_SECTION_VISUALS;
  cards: ReportCard[];
}) {
  const section = REPORT_SECTION_VISUALS[title];
  const SectionIcon = section.icon;
  const accent = REPORT_ACCENTS.slate;

  return (
    <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card sm:p-5">
      <div className="mb-4 flex items-center gap-2.5 border-b border-brand-border pb-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent.icon}`} aria-hidden>
          <SectionIcon className="h-4 w-4" />
        </span>
        <h2 className="text-sm font-semibold tracking-wide text-brand-text">{title === "Stock" ? t("stock") : title === "Production" ? t("production") : t("financial")}</h2>
      </div>
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <ReportCardLink key={card.id} card={card} />
        ))}
      </div>
    </section>
  );
}
