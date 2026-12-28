import { Head, Link, usePage } from "@inertiajs/react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  Boxes,
  CircleDollarSign,
  Factory,
  Layers,
  Package,
  Recycle,
  Scale,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { formatActivityDetail, formatDateTime, formatDisplayDate, formatKgQty, formatPkr, greetingFor } from "@/lib/format";
import { formatActivityTitle } from "@/lib/systemMessages";
import { t } from "@/lib/labels";
import { Button, EmptyState, LowStockAlert } from "@/components/ui";
import { SummaryCard } from "@/components/ui/SummaryCard";
import type { SummaryAccent } from "@/components/ui/summaryCardTheme";
import { ReportBars, withPalette } from "@/reports/charts";

export type DashboardActivity = {
  id: string;
  type: string;
  title: string;
  detail: string;
  occurredAt: string;
  href: string;
};

export type DashboardPayload = {
  stock: {
    rawPlasticKg: number;
    wasteKg: number;
    purchasedDanaKg: number;
    manufacturedDanaKg: number;
    danaKg: number;
    finishedKg: number;
  };
  stockLinks?: {
    rawPlastic: string;
    dana: string;
    finished: string;
  };
  finance: {
    totalSales: number;
    totalPurchases: number;
    expenses: number;
    supplierPayable: number;
    customerReceivable: number;
    supplierCount: number;
    customerCount: number;
  };
  financeLinks?: {
    khata: string;
    khataReport: string;
    dailyClosing: string;
    expenses: string;
    sales: string;
  };
  production: {
    danaKgThisMonth: number;
    bagKgThisMonth: number;
    danaBatchesThisMonth: number;
    bagBatchesThisMonth: number;
  };
  today: {
    wastePurchasedKg: number;
    danaProducedKg: number;
    bagsProducedKg: number;
    salesAmount: number;
    expensesAmount: number;
  };
  finishedByProduct: { label: string; kg: number }[];
  danaToday: {
    inputKg: number;
    goodOutputKg: number;
    wasteKg: number;
    unaccountedKg: number;
    batchCount: number;
  } | null;
  bagsToday: {
    danaKg: number;
    finishedKg: number;
    wasteKg: number;
    differenceKg?: number;
    unaccountedKg: number;
    batchCount: number;
  } | null;
  hallsThisMonth: { hall: string; bagKg: number; wasteKg: number }[];
  activity: DashboardActivity[];
  weekly?: { date: string; label: string; sales: number; purchases: number }[];
  period: {
    timezone: string;
    today: string;
    monthStart: string;
    monthEnd: string;
  };
};

type AuthUser = { name: string };

type KpiAccent =
  | "teal"
  | "blue"
  | "amber"
  | "violet"
  | "slate"
  | "rose"
  | "cyan"
  | "green"
  | "indigo"
  | "orange";

const kpiAccentMap: Record<KpiAccent, SummaryAccent> = {
  teal: "emerald",
  blue: "blue",
  amber: "amber",
  violet: "violet",
  slate: "slate",
  rose: "rose",
  cyan: "cyan",
  green: "green",
  indigo: "indigo",
  orange: "orange",
};

const quickActions = [
  { labelKey: "wastePurchaseAction", href: "/raw-material/receiving/new", icon: Recycle, tone: "teal" },
  { labelKey: "danaPurchaseAction", href: "/dana/purchases/new", icon: ShoppingCart, tone: "blue" },
  { labelKey: "danaProductionAction", href: "/dana/production/new", icon: Factory, tone: "violet" },
  { labelKey: "bagProductionAction", href: "/bags/production/new", icon: ShoppingBag, tone: "teal" },
  { labelKey: "newSale", href: "/sales/invoices/new", icon: Package, tone: "amber" },
  { labelKey: "addExpense", href: "/people/expenses/new", icon: Wallet, tone: "teal" },
] as const;

const defaultStockLinks = {
  rawPlastic: "/raw-material/stock",
  dana: "/dana/inventory",
  finished: "/bags/finished",
};

const defaultFinanceLinks = {
  khata: "/people/khata",
  khataReport: "/reports/khata",
  dailyClosing: "/people/daily-closing",
  expenses: "/people/expenses",
  sales: "/sales/invoices",
};

export function DashboardScreen({ dashboard }: { dashboard: DashboardPayload }) {
  const user = usePage<{ auth: { user: AuthUser | null } }>().props.auth.user;
  const now = new Date();
  const accountName = user?.name?.trim();
  const greeting = accountName ? `${greetingFor(now)}, ${accountName}` : greetingFor(now);
  const stockLinks = { ...defaultStockLinks, ...dashboard.stockLinks };
  const financeLinks = { ...defaultFinanceLinks, ...dashboard.financeLinks };
  const emptyStock = [
    dashboard.stock.rawPlasticKg <= 0
      ? { label: t("rawWastePlastic"), kg: dashboard.stock.rawPlasticKg, href: stockLinks.rawPlastic }
      : null,
    dashboard.stock.danaKg <= 0 ? { label: t("totalDana"), kg: dashboard.stock.danaKg, href: stockLinks.dana } : null,
    dashboard.stock.finishedKg <= 0
      ? { label: t("finishedBags"), kg: dashboard.stock.finishedKg, href: stockLinks.finished }
      : null,
  ].filter((item): item is { label: string; kg: number; href: string } => item !== null);
  const salesChart = withPalette([
    { id: "today-sales", label: t("salesToday"), value: dashboard.today.salesAmount },
    { id: "all-sales", label: t("salesAllTime"), value: dashboard.finance.totalSales },
    { id: "all-purchases", label: t("purchasesAllTime"), value: dashboard.finance.totalPurchases },
    { id: "today-expenses", label: t("expensesToday"), value: dashboard.today.expensesAmount },
  ]);
  const productionChart = withPalette([
    { id: "dana-today", label: t("danaProducedToday"), value: dashboard.today.danaProducedKg },
    { id: "bags-today", label: t("bagsProducedToday"), value: dashboard.today.bagsProducedKg },
    { id: "dana-month", label: t("danaThisMonth"), value: dashboard.production.danaKgThisMonth },
    { id: "bags-month", label: t("bagsThisMonth"), value: dashboard.production.bagKgThisMonth },
  ]);
  const productChart = withPalette(
    dashboard.finishedByProduct.map((row) => ({ id: row.label, label: row.label, value: row.kg })),
  );
  const hallChart = withPalette(
    dashboard.hallsThisMonth.map((row) => ({ id: row.hall, label: row.hall, value: row.bagKg })),
  );

  return (
    <div className="dash-page w-full">
      <Head title={t("dashboard")} />
      <Breadcrumb items={[{ label: t("home"), href: "/" }, { label: t("dashboard") }]} />
      <header className="dash-welcome" aria-label={t("welcome")}>
        <div className="dash-welcome-head">
          <div className="dash-welcome-copy">
            <span className="dash-welcome-accent" aria-hidden />
            <div>
              <h1 className="dash-welcome-title" suppressHydrationWarning>
                {greeting}
              </h1>
              <p className="dash-welcome-meta">
                {formatDisplayDate(dashboard.period.today)} · {t("confirmedFigures")}
              </p>
            </div>
          </div>
        </div>
        <div className="dash-quick-actions">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.href} href={action.href} className="dash-quick-action">
                <span className={`dash-quick-action-icon dash-kpi-icon--${action.tone}`} aria-hidden>
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
                {t(action.labelKey)}
              </Link>
            );
          })}
        </div>
      </header>

      <LowStockAlert items={emptyStock} />

      <section className="dash-section" aria-label={t("money")}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">{t("money")}</h2>
            <p className="dash-section-sub">{t("moneyStaySeparate")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={financeLinks.khata} className="dash-panel-link">
              {t("khata")}
            </Link>
            <Link href={financeLinks.khataReport} className="dash-panel-link">
              {t("khataReport")}
            </Link>
            <Link href={financeLinks.dailyClosing} className="dash-panel-link">
              {t("dailyClosing")}
            </Link>
          </div>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-3 summary-grid">
          <DashboardKpi
            label={t("youWillReceive")}
            value={formatPkr(dashboard.finance.customerReceivable)}
            hint={`${dashboard.finance.customerCount} ${t("customersWithBalance")}`}
            href={financeLinks.khata}
            icon={Users}
            accent="green"
          />
          <DashboardKpi
            label={t("youWillPay")}
            value={formatPkr(dashboard.finance.supplierPayable)}
            hint={`${dashboard.finance.supplierCount} ${t("suppliersWithBalance")}`}
            href={financeLinks.khata}
            icon={CircleDollarSign}
            accent="rose"
          />
          <DashboardKpi
            label={t("totalExpenses")}
            value={formatPkr(dashboard.finance.expenses)}
            hint={t("allTime")}
            href={financeLinks.expenses}
            icon={Scale}
            accent="slate"
          />
        </div>
        <p className="mt-3 text-xs text-brand-muted">
          {t("cashOnDailyClosing")}
        </p>
      </section>

      <section className="dash-section" aria-label={t("salesAndProduction")}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">{t("salesAndProduction")}</h2>
            <p className="dash-section-sub">{t("confirmedFiguresOnDashboard")}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="dash-panel">
            <h3 className="dash-panel-title mb-3">{t("sales")}</h3>
            <ReportBars rows={salesChart} unit="PKR" />
          </article>
          <article className="dash-panel">
            <h3 className="dash-panel-title mb-3">{t("production")}</h3>
            <ReportBars rows={productionChart} unit="KG" />
          </article>
          <article className="dash-panel">
            <h3 className="dash-panel-title mb-3">{t("finishedStockByProduct")}</h3>
            <ReportBars rows={productChart} unit="KG" />
          </article>
          <article className="dash-panel">
            <h3 className="dash-panel-title mb-3">{t("bagProductionByHall")}</h3>
            <ReportBars rows={hallChart} unit="KG" />
          </article>
        </div>
      </section>

      <section className="dash-section" aria-label={t("currentStock")}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">{t("currentStock")}</h2>
            <p className="dash-section-sub">{t("availableKg")}</p>
          </div>
          <Link href="/reports/stock-report" className="dash-panel-link">
            {t("stockReport")}
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-5 summary-grid">
          <DashboardKpi
            label={t("rawWastePlastic")}
            value={formatKgQty(dashboard.stock.rawPlasticKg)}
            hint={t("wastePurchasesOnHand")}
            href={stockLinks.rawPlastic}
            icon={Recycle}
            accent="slate"
          />
          <DashboardKpi
            label={t("purchasedDana")}
            value={formatKgQty(dashboard.stock.purchasedDanaKg)}
            href={stockLinks.dana}
            icon={ShoppingCart}
            accent="slate"
          />
          <DashboardKpi
            label={t("manufacturedDana")}
            value={formatKgQty(dashboard.stock.manufacturedDanaKg)}
            href={stockLinks.dana}
            icon={Layers}
            accent="slate"
          />
          <DashboardKpi
            label={t("totalDana")}
            value={formatKgQty(dashboard.stock.danaKg)}
            hint={t("purchasedPlusManufactured")}
            href={stockLinks.dana}
            icon={Scale}
            accent="slate"
          />
          <DashboardKpi
            label={t("finishedBags")}
            value={formatKgQty(dashboard.stock.finishedKg)}
            href={stockLinks.finished}
            icon={ShoppingBag}
            accent="slate"
          />
        </div>
      </section>

      <section className="dash-section" aria-label={t("todaysActivity")}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">{t("todaysActivity")}</h2>
            <p className="dash-section-sub">{t("confirmedDocumentsFor")} {formatDisplayDate(dashboard.period.today)}</p>
          </div>
          <Link href="/reports" className="dash-panel-link">
            {t("reports")}
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-5 summary-grid">
          <DashboardKpi
            label={t("wastePurchased")}
            value={formatKgQty(dashboard.today.wastePurchasedKg)}
            href="/raw-material/receiving"
            icon={Truck}
            accent="slate"
          />
          <DashboardKpi
            label={t("danaProduced")}
            value={formatKgQty(dashboard.today.danaProducedKg)}
            href="/dana/production"
            icon={Factory}
            accent="slate"
          />
          <DashboardKpi
            label={t("bagsProduced")}
            value={formatKgQty(dashboard.today.bagsProducedKg)}
            href="/bags/production"
            icon={Package}
            accent="slate"
          />
          <DashboardKpi
            label={t("sales")}
            value={formatPkr(dashboard.today.salesAmount)}
            href={financeLinks.sales}
            icon={TrendingUp}
            accent="green"
          />
          <DashboardKpi
            label={t("expenses")}
            value={formatPkr(dashboard.today.expensesAmount)}
            href={financeLinks.expenses}
            icon={Wallet}
            accent="rose"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="dash-panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="dash-panel-title">{t("stockByProduct")}</h2>
            <Link href="/bags/finished" className="dash-panel-link">
              {t("finishedStock")}
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <StockChip label={t("rawWastePlastic")} kg={dashboard.stock.rawPlasticKg} href={stockLinks.rawPlastic} />
            <StockChip label={t("totalDana")} kg={dashboard.stock.danaKg} href={stockLinks.dana} />
            <StockChip label={t("finishedBags")} kg={dashboard.stock.finishedKg} href={stockLinks.finished} />
          </div>
          {dashboard.finishedByProduct.length > 0 ? (
            <ul className="mt-4 divide-y divide-brand-border border-t border-brand-border pt-2">
              {dashboard.finishedByProduct.map((row) => (
                <li key={row.label} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-medium text-brand-text">{row.label}</span>
                  <span className="tabular-nums text-brand-muted">{formatKgQty(row.kg)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-brand-muted">{t("noFinishedBagStock")}</p>
          )}
        </article>

        <article className="dash-panel">
          <h2 className="dash-panel-title mb-3">{t("productionThisMonth")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <DashboardKpi
              label={t("danaOutput")}
              value={formatKgQty(dashboard.production.danaKgThisMonth)}
              hint={`${dashboard.production.danaBatchesThisMonth} ${t("batches")}`}
              icon={Factory}
              accent="indigo"
            />
            <DashboardKpi
              label={t("bagOutput")}
              value={formatKgQty(dashboard.production.bagKgThisMonth)}
              hint={`${dashboard.production.bagBatchesThisMonth} ${t("batches")}`}
              icon={ShoppingBag}
              accent="cyan"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button href="/dana/production" size="sm" variant="outline">
              {t("danaProduction")}
            </Button>
            <Button href="/bags/production" size="sm" variant="outline">
              {t("bagProduction")}
            </Button>
            <Button href="/reports" size="sm" variant="outline">
              <Banknote className="h-4 w-4" aria-hidden />
              {t("reports")}
            </Button>
          </div>
        </article>
      </section>

      <article className="dash-panel">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="dash-panel-title">{t("recentActivity")}</h2>
          <Link href="/reports" className="dash-panel-link">
            {t("allReports")}
          </Link>
        </div>
        {dashboard.activity.length === 0 ? (
          <EmptyState
            compact
            title={t("noConfirmedTransactions")}
            description={t("noConfirmedTransactionsHelp")}
          />
        ) : (
          <ul className="divide-y divide-brand-border">
            {dashboard.activity.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="dash-activity-link">
                  <span>
                    <span className="block text-sm font-semibold text-brand-text">{formatActivityTitle(item.title)}</span>
                    <span className="block text-xs text-brand-muted">{formatActivityDetail(item.detail)}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-brand-muted">{formatDateTime(item.occurredAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </article>

      <section className="dash-section dash-section--muted" aria-label={t("productionUnaccounted")}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">{t("productionLeftover")}</h2>
            <p className="dash-section-sub">{t("productionLeftoverHelp")}</p>
          </div>
          <Link href="/reports/dana-production" className="dash-panel-link">
            {t("danaReport")}
          </Link>
        </div>
        {dashboard.danaToday || dashboard.bagsToday ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <article className="dash-panel">
              <h3 className="dash-panel-title mb-3">{t("danaProduction")}</h3>
              {dashboard.danaToday ? (
                <ul className="space-y-2">
                  {[
                    { label: t("input"), value: dashboard.danaToday.inputKg },
                    { label: t("goodOutput"), value: dashboard.danaToday.goodOutputKg },
                    { label: t("scrap"), value: dashboard.danaToday.wasteKg },
                    { label: t("differenceInKg"), value: dashboard.danaToday.unaccountedKg },
                  ].map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-3 border-b border-brand-border py-2 last:border-0">
                      <span className="text-sm text-brand-muted">{row.label}</span>
                      <span className="text-sm font-semibold tabular-nums text-brand-text">{formatKgQty(row.value)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-brand-muted">{t("noConfirmedDanaToday")}</p>
              )}
            </article>
            <article className="dash-panel">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="dash-panel-title">{t("bagProduction")}</h3>
                <Link href="/reports/bag-production" className="dash-panel-link">
                  {t("bagReport")}
                </Link>
              </div>
              {dashboard.bagsToday ? (
                <ul className="space-y-2">
                  {[
                    { label: t("danaConsumed"), value: dashboard.bagsToday.danaKg },
                    { label: t("finishedBags"), value: dashboard.bagsToday.finishedKg },
                    { label: t("difference"), value: dashboard.bagsToday.differenceKg ?? dashboard.bagsToday.finishedKg - dashboard.bagsToday.danaKg },
                    { label: t("waste"), value: dashboard.bagsToday.wasteKg },
                  ].map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-3 border-b border-brand-border py-2 last:border-0">
                      <span className="text-sm text-brand-muted">{row.label}</span>
                      <span className="text-sm font-semibold tabular-nums text-brand-text">{formatKgQty(row.value)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-brand-muted">{t("noConfirmedBagToday")}</p>
              )}
            </article>
          </div>
        ) : (
          <p className="text-sm text-brand-muted">{t("noConfirmedProductionToday")}</p>
        )}
      </section>
    </div>
  );
}

function DashboardKpi({
  label,
  value,
  hint,
  href,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon: LucideIcon;
  accent: KpiAccent;
}) {
  const card = (
    <SummaryCard
      label={label}
      value={value}
      hint={hint}
      icon={icon}
      accent={kpiAccentMap[accent]}
      className="h-full"
    />
  );

  if (href) {
    return (
      <Link href={href} className="summary-card-link h-full">
        {card}
      </Link>
    );
  }

  return card;
}

function StockChip({ label, kg, href }: { label: string; kg: number; href: string }) {
  return (
    <Link href={href} className="dash-stock-chip">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums text-brand-navy">{formatKgQty(kg)}</p>
      <Boxes className="mx-auto mt-2 h-4 w-4 text-brand-emerald" aria-hidden />
    </Link>
  );
}
