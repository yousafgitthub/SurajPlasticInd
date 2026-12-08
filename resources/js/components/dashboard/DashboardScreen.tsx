import { Link, usePage } from "@inertiajs/react";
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
import { formatDateTime, formatKgQty, formatPkr, greetingFor } from "@/lib/format";
import { Button, EmptyState } from "@/components/ui";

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
  hallsThisMonth: unknown[];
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

type KpiAccent = "teal" | "blue" | "amber" | "violet" | "slate" | "rose" | "cyan";

const quickActions = [
  { label: "Waste purchase", href: "/raw-material/receiving/new", icon: Recycle, tone: "teal" },
  { label: "Dana purchase", href: "/dana/purchases/new", icon: ShoppingCart, tone: "blue" },
  { label: "Dana production", href: "/dana/production/new", icon: Factory, tone: "violet" },
  { label: "Bag production", href: "/bags/production/new", icon: ShoppingBag, tone: "teal" },
  { label: "New sale", href: "/sales/invoices/new", icon: Package, tone: "amber" },
  { label: "Add expense", href: "/people/expenses", icon: Wallet, tone: "teal" },
] as const;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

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
  const greeting = `${greetingFor(now)}, ${firstName(user?.name ?? "there")}`;
  const stockLinks = { ...defaultStockLinks, ...dashboard.stockLinks };
  const financeLinks = { ...defaultFinanceLinks, ...dashboard.financeLinks };

  return (
    <div className="dash-page w-full max-w-[1400px]">
      <header className="dash-welcome" aria-label="Welcome">
        <div className="dash-welcome-head">
          <div className="dash-welcome-copy">
            <span className="dash-welcome-accent" aria-hidden />
            <div>
              <h1 className="dash-welcome-title" suppressHydrationWarning>
                {greeting}
              </h1>
              <p className="dash-welcome-meta">
                {dashboard.period.today} · Posted factory figures (Karachi time)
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
                {action.label}
              </Link>
            );
          })}
        </div>
      </header>

      <section className="dash-section" aria-label="Current stock">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Current stock</h2>
            <p className="dash-section-sub">Available KG from the stock ledger</p>
          </div>
          <Link href="/reports/stock-report" className="dash-panel-link">
            Stock report
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-5">
          <DashboardKpi
            label="Raw / waste plastic"
            value={formatKgQty(dashboard.stock.rawPlasticKg)}
            hint="Waste purchases on hand"
            href={stockLinks.rawPlastic}
            icon={Recycle}
            accent="teal"
            wash="mint"
          />
          <DashboardKpi
            label="Purchased Dana"
            value={formatKgQty(dashboard.stock.purchasedDanaKg)}
            href={stockLinks.dana}
            icon={ShoppingCart}
            accent="blue"
            wash="sky"
          />
          <DashboardKpi
            label="Manufactured Dana"
            value={formatKgQty(dashboard.stock.manufacturedDanaKg)}
            href={stockLinks.dana}
            icon={Layers}
            accent="amber"
            wash="sand"
          />
          <DashboardKpi
            label="Total Dana"
            value={formatKgQty(dashboard.stock.danaKg)}
            hint="Purchased + manufactured"
            href={stockLinks.dana}
            icon={Scale}
            accent="cyan"
            wash="sky"
          />
          <DashboardKpi
            label="Finished bags"
            value={formatKgQty(dashboard.stock.finishedKg)}
            href={stockLinks.finished}
            icon={ShoppingBag}
            accent="violet"
            wash="lilac"
          />
        </div>
      </section>

      <section className="dash-section" aria-label="Today's activity">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Today&apos;s activity</h2>
            <p className="dash-section-sub">Posted documents for {dashboard.period.today}</p>
          </div>
          <Link href="/reports" className="dash-panel-link">
            Reports
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-5">
          <DashboardKpi
            label="Waste purchased"
            value={formatKgQty(dashboard.today.wastePurchasedKg)}
            href="/raw-material/receiving"
            icon={Truck}
            accent="slate"
          />
          <DashboardKpi
            label="Dana produced"
            value={formatKgQty(dashboard.today.danaProducedKg)}
            href="/dana/production"
            icon={Factory}
            accent="teal"
          />
          <DashboardKpi
            label="Bags produced"
            value={formatKgQty(dashboard.today.bagsProducedKg)}
            href="/bags/production"
            icon={Package}
            accent="blue"
          />
          <DashboardKpi
            label="Sales"
            value={formatPkr(dashboard.today.salesAmount)}
            href={financeLinks.sales}
            icon={TrendingUp}
            accent="amber"
          />
          <DashboardKpi
            label="Expenses"
            value={formatPkr(dashboard.today.expensesAmount)}
            href={financeLinks.expenses}
            icon={Wallet}
            accent="rose"
          />
        </div>
      </section>

      <section className="dash-section" aria-label="Financial overview">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Financial overview</h2>
            <p className="dash-section-sub">Customer receivables and supplier payables are kept separate</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={financeLinks.khata} className="dash-panel-link">
              Khata
            </Link>
            <Link href={financeLinks.khataReport} className="dash-panel-link">
              Khata report
            </Link>
            <Link href={financeLinks.dailyClosing} className="dash-panel-link">
              Daily closing
            </Link>
          </div>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-3">
          <DashboardKpi
            label="Customer receivables"
            value={formatPkr(dashboard.finance.customerReceivable)}
            hint={`${dashboard.finance.customerCount} customer(s) with balance`}
            href={financeLinks.khata}
            icon={Users}
            accent="teal"
          />
          <DashboardKpi
            label="Supplier payables"
            value={formatPkr(dashboard.finance.supplierPayable)}
            hint={`${dashboard.finance.supplierCount} supplier(s) with balance`}
            href={financeLinks.khata}
            icon={CircleDollarSign}
            accent="amber"
          />
          <DashboardKpi
            label="Posted expenses"
            value={formatPkr(dashboard.finance.expenses)}
            hint="All-time posted expense documents"
            href={financeLinks.expenses}
            icon={Scale}
            accent="rose"
          />
        </div>
        <p className="mt-3 text-xs text-brand-muted">
          Cash and bank are recorded on Daily closing for a chosen date. There is no live cash ledger on this dashboard.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="dash-panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="dash-panel-title">Stock by product</h2>
            <Link href="/bags/finished" className="dash-panel-link">
              Finished stock
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <StockChip label="Raw / waste plastic" kg={dashboard.stock.rawPlasticKg} href={stockLinks.rawPlastic} />
            <StockChip label="Total Dana" kg={dashboard.stock.danaKg} href={stockLinks.dana} />
            <StockChip label="Finished bags" kg={dashboard.stock.finishedKg} href={stockLinks.finished} />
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
            <p className="mt-3 text-sm text-brand-muted">No finished bag stock by product yet.</p>
          )}
        </article>

        <article className="dash-panel">
          <h2 className="dash-panel-title mb-3">Production this month</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <DashboardKpi
              label="Dana output"
              value={formatKgQty(dashboard.production.danaKgThisMonth)}
              hint={`${dashboard.production.danaBatchesThisMonth} batch(es)`}
              icon={Factory}
              accent="teal"
            />
            <DashboardKpi
              label="Bag output"
              value={formatKgQty(dashboard.production.bagKgThisMonth)}
              hint={`${dashboard.production.bagBatchesThisMonth} batch(es)`}
              icon={ShoppingBag}
              accent="blue"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button href="/dana/production" size="sm" variant="outline">
              Dana production
            </Button>
            <Button href="/bags/production" size="sm" variant="outline">
              Bag production
            </Button>
            <Button href="/reports" size="sm" variant="outline">
              <Banknote className="h-4 w-4" aria-hidden />
              Reports
            </Button>
          </div>
        </article>
      </section>

      <article className="dash-panel">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="dash-panel-title">Recent activity</h2>
          <Link href="/reports" className="dash-panel-link">
            All reports
          </Link>
        </div>
        {dashboard.activity.length === 0 ? (
          <EmptyState
            compact
            title="No posted transactions"
            description="Posted purchases, production, sales, expenses, and payments will appear here."
          />
        ) : (
          <ul className="divide-y divide-brand-border">
            {dashboard.activity.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="dash-activity-link">
                  <span>
                    <span className="block text-sm font-semibold text-brand-text">{item.title}</span>
                    <span className="block text-xs text-brand-muted">{item.detail}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-brand-muted">{formatDateTime(item.occurredAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </article>

      <section className="dash-section dash-section--muted" aria-label="Production unaccounted">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Production leftover (today)</h2>
            <p className="dash-section-sub">
              Input not yet mapped on posted batches. Not waste, not money, and not affected by purchases, sales, expenses, or payments.
            </p>
          </div>
          <Link href="/reports/dana-production" className="dash-panel-link">
            Dana report
          </Link>
        </div>
        {dashboard.danaToday || dashboard.bagsToday ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <article className="dash-panel">
              <h3 className="dash-panel-title mb-3">Dana production</h3>
              {dashboard.danaToday ? (
                <ul className="space-y-2">
                  {[
                    { label: "Input", value: dashboard.danaToday.inputKg },
                    { label: "Good output", value: dashboard.danaToday.goodOutputKg },
                    { label: "Scrap", value: dashboard.danaToday.wasteKg },
                    { label: "Unaccounted", value: dashboard.danaToday.unaccountedKg },
                  ].map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-3 border-b border-brand-border py-2 last:border-0">
                      <span className="text-sm text-brand-muted">{row.label}</span>
                      <span className="text-sm font-semibold tabular-nums text-brand-text">{formatKgQty(row.value)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-brand-muted">No posted Dana batches today.</p>
              )}
            </article>
            <article className="dash-panel">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="dash-panel-title">Bag production</h3>
                <Link href="/reports/bag-production" className="dash-panel-link">
                  Bag report
                </Link>
              </div>
              {dashboard.bagsToday ? (
                <ul className="space-y-2">
                  {[
                    { label: "Dana consumed", value: dashboard.bagsToday.danaKg },
                    { label: "Finished bags", value: dashboard.bagsToday.finishedKg },
                    { label: "Difference", value: dashboard.bagsToday.differenceKg ?? dashboard.bagsToday.finishedKg - dashboard.bagsToday.danaKg },
                    { label: "Waste", value: dashboard.bagsToday.wasteKg },
                  ].map((row) => (
                    <li key={row.label} className="flex items-center justify-between gap-3 border-b border-brand-border py-2 last:border-0">
                      <span className="text-sm text-brand-muted">{row.label}</span>
                      <span className="text-sm font-semibold tabular-nums text-brand-text">{formatKgQty(row.value)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-brand-muted">No posted bag batches today.</p>
              )}
            </article>
          </div>
        ) : (
          <p className="text-sm text-brand-muted">No posted production today.</p>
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
  icon: Icon,
  accent,
  wash,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon: LucideIcon;
  accent: KpiAccent;
  wash?: "mint" | "sky" | "lilac" | "sand";
}) {
  const body = (
    <>
      <div className="dash-kpi-top">
        <div>
          <p className="dash-kpi-label">{label}</p>
          <p className="dash-kpi-value">{value}</p>
        </div>
        <span className={`dash-kpi-icon dash-kpi-icon--round dash-kpi-icon--${accent}`} aria-hidden>
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
      </div>
      {hint ? <p className="dash-kpi-hint">{hint}</p> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={wash ? `dash-kpi dash-kpi--${wash}` : "dash-kpi"}>
        {body}
      </Link>
    );
  }

  return <article className={wash ? `dash-kpi dash-kpi--${wash}` : "dash-kpi"}>{body}</article>;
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
