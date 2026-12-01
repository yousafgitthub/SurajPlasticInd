import { Link, usePage } from "@inertiajs/react";
import {
  Banknote,
  Boxes,
  Factory,
  Package,
  Recycle,
  ShoppingBag,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { formatDateTime, formatKgQty, formatPkr, greetingFor } from "@/lib/format";
import { Button, EmptyState, SummaryCard } from "@/components/ui";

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
  danaToday: unknown;
  hallsThisMonth: unknown[];
  activity: DashboardActivity[];
  period: {
    timezone: string;
    today: string;
    monthStart: string;
    monthEnd: string;
  };
};

type AuthUser = { name: string };

const quickActions = [
  { label: "Waste purchase", href: "/raw-material/receiving/new", icon: Recycle },
  { label: "Dana purchase", href: "/dana/purchases/new", icon: ShoppingCart },
  { label: "Dana production", href: "/dana/production/new", icon: Factory },
  { label: "Bag production", href: "/bags/production/new", icon: ShoppingBag },
  { label: "New sale", href: "/sales/invoices/new", icon: Package },
  { label: "Add expense", href: "/people/expenses", icon: Wallet },
] as const;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

export function DashboardScreen({ dashboard }: { dashboard: DashboardPayload }) {
  const user = usePage<{ auth: { user: AuthUser | null } }>().props.auth.user;
  const now = new Date();
  const greeting = `${greetingFor(now)}, ${firstName(user?.name ?? "there")}`;

  return (
    <div className="w-full max-w-[1400px]">
      <header className="mb-6 rounded-card border border-brand-border bg-white p-5 shadow-card">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="page-title text-[26px] sm:text-[28px]" suppressHydrationWarning>
              {greeting}
            </h1>
            <div className="page-accent" />
            <p className="mt-2 text-sm text-brand-muted">
              {dashboard.period.today} · Factory overview from posted MySQL records (Karachi time).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="inline-flex items-center gap-2 rounded-lg border border-brand-border bg-[#f8fafc] px-3 py-2 text-sm font-semibold text-brand-text hover:border-brand-emerald hover:bg-white"
                >
                  <Icon className="h-4 w-4 text-brand-emerald" aria-hidden />
                  {action.label}
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      <section className="mb-4" aria-label="Inventory KPIs">
        <h2 className="section-title mb-3">Inventory</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Available waste stock" value={formatKgQty(dashboard.stock.wasteKg)} hint="Recorded waste lots" />
          <SummaryCard label="Available Dana stock" value={formatKgQty(dashboard.stock.danaKg)} hint="Manufactured and purchased" />
          <SummaryCard label="Finished bag stock" value={formatKgQty(dashboard.stock.finishedKg)} hint="All products" />
          <SummaryCard label="Raw plastic stock" value={formatKgQty(dashboard.stock.rawPlasticKg)} hint="Sorted and unsorted lots" />
        </div>
      </section>

      <section className="mb-4" aria-label="Today's activity">
        <h2 className="section-title mb-3">Today&apos;s activity</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Waste purchased today" value={formatKgQty(dashboard.today.wastePurchasedKg)} />
          <SummaryCard label="Dana produced today" value={formatKgQty(dashboard.today.danaProducedKg)} tone="emerald" />
          <SummaryCard label="Bags produced today" value={formatKgQty(dashboard.today.bagsProducedKg)} tone="blue" />
          <SummaryCard label="Sales today" value={formatPkr(dashboard.today.salesAmount)} tone="warning" />
        </div>
      </section>

      <section className="mb-4" aria-label="Financial overview">
        <h2 className="section-title mb-3">Financial overview</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryCard
            label="Customer outstanding"
            value={formatPkr(dashboard.finance.customerReceivable)}
            hint={`${dashboard.finance.customerCount} customer(s) with balance`}
          />
          <SummaryCard
            label="Supplier outstanding"
            value={formatPkr(dashboard.finance.supplierPayable)}
            hint={`${dashboard.finance.supplierCount} supplier(s) with balance`}
          />
          <SummaryCard label="Total expenses (posted)" value={formatPkr(dashboard.finance.expenses)} hint="All posted expense documents" />
        </div>
      </section>

      <section className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="section-title">Stock overview</h2>
            <Link href="/bags/finished" className="text-xs font-semibold text-brand-emerald hover:underline">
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

        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <h2 className="section-title mb-3">Production this month</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <SummaryCard label="Dana output" value={formatKgQty(dashboard.production.danaKgThisMonth)} hint={`${dashboard.production.danaBatchesThisMonth} batch(es)`} />
            <SummaryCard label="Bag output" value={formatKgQty(dashboard.production.bagKgThisMonth)} hint={`${dashboard.production.bagBatchesThisMonth} batch(es)`} tone="emerald" />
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

      <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="section-title">Recent transactions</h2>
          <Link href="/reports" className="text-xs font-semibold text-brand-emerald hover:underline">
            All reports
          </Link>
        </div>
        {dashboard.activity.length === 0 ? (
          <EmptyState compact title="No posted transactions" description="Posted purchases, production, sales, and expenses will appear here." />
        ) : (
          <ul className="divide-y divide-brand-border">
            {dashboard.activity.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="flex items-start justify-between gap-3 py-2.5 hover:bg-[#f8fafc]">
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

function StockChip({ label, kg, href }: { label: string; kg: number; href: string }) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-brand-border bg-[#f8fafc] px-3 py-3 text-center transition hover:border-brand-emerald hover:bg-white"
    >
      <p className="text-xs font-medium text-brand-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-brand-text">{formatKgQty(kg)}</p>
      <Boxes className="mx-auto mt-2 h-4 w-4 text-brand-emerald" aria-hidden />
    </Link>
  );
}