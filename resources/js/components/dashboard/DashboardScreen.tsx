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
import { ProductionStats, type DanaToday } from "./charts";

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
    danaKg: number;
    finishedKg: number;
    wasteKg: number;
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
  };
  finishedByProduct: { label: string; kg: number }[];
  danaToday: DanaToday | null;
  bagsToday: {
    danaKg: number;
    finishedKg: number;
    wasteKg: number;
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

export function DashboardScreen({ dashboard }: { dashboard: DashboardPayload }) {
  const user = usePage<{ auth: { user: AuthUser | null } }>().props.auth.user;
  const now = new Date();
  const greeting = `${greetingFor(now)}, ${firstName(user?.name ?? "there")}`;

  return (
    <div className="dash-page w-full max-w-[1400px]">
      <header className="dash-welcome" aria-label="Welcome">
        <div className="dash-welcome-photo" aria-hidden />
        <div className="dash-welcome-head">
          <div className="dash-welcome-copy">
            <span className="dash-welcome-accent" aria-hidden />
            <div>
              <h1 className="dash-welcome-title" suppressHydrationWarning>
                {greeting}{" "}
                <span aria-hidden>👋</span>
              </h1>
              <p className="dash-welcome-meta">
                {dashboard.period.today} · Factory overview from posted MySQL records (Karachi time).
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

      <section className="dash-section" aria-label="Inventory KPIs">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Inventory</h2>
            <p className="dash-section-sub">Posted stock balances across factory lots</p>
          </div>
          <Link href="/reports" className="dash-panel-link">
            View all
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-4">
          <DashboardKpi
            label="Available waste stock"
            value={formatKgQty(dashboard.stock.wasteKg)}
            hint="Recorded waste lots"
            icon={Recycle}
            accent="teal"
            wash="mint"
          />
          <DashboardKpi
            label="Available Dana stock"
            value={formatKgQty(dashboard.stock.danaKg)}
            hint="Manufactured and purchased"
            icon={Layers}
            accent="blue"
            wash="sky"
          />
          <DashboardKpi
            label="Finished bag stock"
            value={formatKgQty(dashboard.stock.finishedKg)}
            hint="All products"
            icon={ShoppingBag}
            accent="violet"
            wash="lilac"
          />
          <DashboardKpi
            label="Raw plastic stock"
            value={formatKgQty(dashboard.stock.rawPlasticKg)}
            hint="Sorted and unsorted lots"
            icon={Boxes}
            accent="amber"
            wash="sand"
          />
        </div>
      </section>

      <section className="dash-section" aria-label="Today's activity">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Today&apos;s activity</h2>
            <p className="dash-section-sub">Posted movements for the current factory day</p>
          </div>
          <Link href="/reports" className="dash-panel-link">
            View details
          </Link>
        </div>
        <div className="dash-kpi-grid dash-kpi-grid-4">
          <DashboardKpi
            label="Waste purchased today"
            value={formatKgQty(dashboard.today.wastePurchasedKg)}
            icon={Truck}
            accent="slate"
          />
          <DashboardKpi
            label="Dana produced today"
            value={formatKgQty(dashboard.today.danaProducedKg)}
            icon={Factory}
            accent="teal"
          />
          <DashboardKpi
            label="Bags produced today"
            value={formatKgQty(dashboard.today.bagsProducedKg)}
            icon={Package}
            accent="blue"
          />
          <DashboardKpi
            label="Sales today"
            value={formatPkr(dashboard.today.salesAmount)}
            icon={TrendingUp}
            accent="amber"
          />
        </div>
      </section>

      <section className="dash-section" aria-label="Production unaccounted">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Production unaccounted (today)</h2>
            <p className="dash-section-sub">
              Leftover KG on posted batches. Not waste, not money, and not affected by purchases, sales, expenses, or payments.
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
                <ProductionStats production={dashboard.danaToday} />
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
                    { label: "Dana used", value: dashboard.bagsToday.danaKg },
                    { label: "Finished", value: dashboard.bagsToday.finishedKg },
                    { label: "Waste", value: dashboard.bagsToday.wasteKg },
                    { label: "Unaccounted", value: dashboard.bagsToday.unaccountedKg },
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
          <p className="text-sm text-brand-muted">No posted production today, so there is no unaccounted KG to show.</p>
        )}
      </section>

      <section className="dash-section" aria-label="Financial overview">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Financial overview</h2>
            <p className="dash-section-sub">Posted receivables, payables, and expenses</p>
          </div>
        </div>
        <div className="dash-finance-grid">
          <div className="dash-kpi-grid dash-kpi-grid-3">
          <DashboardKpi
            label="Customer outstanding"
            value={formatPkr(dashboard.finance.customerReceivable)}
            hint={`${dashboard.finance.customerCount} customer(s) with balance`}
            icon={Users}
            accent="teal"
          />
          <DashboardKpi
            label="Supplier outstanding"
            value={formatPkr(dashboard.finance.supplierPayable)}
            hint={`${dashboard.finance.supplierCount} supplier(s) with balance`}
            icon={CircleDollarSign}
            accent="amber"
          />
          <DashboardKpi
            label="Total expenses (posted)"
            value={formatPkr(dashboard.finance.expenses)}
            hint="All posted expense documents"
            icon={Scale}
            accent="rose"
          />
          </div>
          {dashboard.weekly && dashboard.weekly.length > 0 ? <WeeklyChart points={dashboard.weekly} /> : null}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="dash-panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="dash-panel-title">Stock overview</h2>
            <Link href="/bags/finished" className="dash-panel-link">
              Finished stock
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <StockChip label="Waste" kg={dashboard.stock.wasteKg} href="/waste/stock" />
            <StockChip label="Dana" kg={dashboard.stock.danaKg} href="/dana/stock" />
            <StockChip label="Finished bags" kg={dashboard.stock.finishedKg} href="/bags/finished" />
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
          <h2 className="dash-panel-title">Recent transactions</h2>
          <Link href="/reports" className="dash-panel-link">
            All reports
          </Link>
        </div>
        {dashboard.activity.length === 0 ? (
          <EmptyState compact title="No posted transactions" description="Posted purchases, production, sales, and expenses will appear here." />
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
    </div>
  );
}

function DashboardKpi({
  label,
  value,
  hint,
  icon: Icon,
  accent,
  wash,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: LucideIcon;
  accent: KpiAccent;
  wash?: "mint" | "sky" | "lilac" | "sand";
}) {
  return (
    <article className={wash ? `dash-kpi dash-kpi--${wash}` : "dash-kpi"}>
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
    </article>
  );
}

function WeeklyChart({ points }: { points: { label: string; sales: number; purchases: number }[] }) {
  const width = 320;
  const height = 140;
  const pad = 16;
  const max = Math.max(1, ...points.flatMap((point) => [point.sales, point.purchases]));
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const y = (value: number) => height - pad - (value / max) * (height - pad * 2);
  const path = (key: "sales" | "purchases") =>
    points.map((point, index) => `${index === 0 ? "M" : "L"} ${pad + index * step} ${y(point[key])}`).join(" ");

  return (
    <article className="dash-chart" aria-label="Sales and purchases, last 7 days">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="dash-panel-title">Overview (Last 7 Days)</h3>
        <div className="dash-chart-legend">
          <span>
            <i className="dash-dot" style={{ background: "#2563EB" }} /> Sales
          </span>
          <span>
            <i className="dash-dot" style={{ background: "#16A36A" }} /> Purchases
          </span>
        </div>
      </div>
      <svg className="dash-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img">
        <path d={path("sales")} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={path("purchases")} fill="none" stroke="#16A36A" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-brand-muted">
        {points.map((point) => (
          <span key={point.label}>{point.label}</span>
        ))}
      </div>
    </article>
  );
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