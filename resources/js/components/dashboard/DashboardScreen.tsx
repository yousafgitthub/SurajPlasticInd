import { Link, usePage } from "@inertiajs/react";
import {
  Factory,
  Filter,
  Package,
  Recycle,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { formatDateTime, formatKgQty, formatPkr, greetingFor } from "@/lib/format";
import { Button, EmptyState, SummaryCard } from "@/components/ui";
import { HallChart, ProductionStats, type DanaToday, type HallRow } from "./charts";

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
  danaToday: DanaToday | null;
  hallsThisMonth: HallRow[];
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
  { label: "Receive plastic", href: "/raw-material/receiving/new", icon: Package },
  { label: "Sort plastic", href: "/raw-material/sorting", icon: Filter },
  { label: "Dana production", href: "/dana/production/new", icon: Factory },
  { label: "Bag production", href: "/bags/production/new", icon: ShoppingBag },
  { label: "Record expense", href: "/people/expenses", icon: Wallet },
  { label: "Waste register", href: "/waste/register", icon: Recycle },
] as const;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

export function DashboardScreen({ dashboard }: { dashboard: DashboardPayload }) {
  const user = usePage<{ auth: { user: AuthUser | null } }>().props.auth.user;
  const now = new Date();
  const greeting = `${greetingFor(now)}, ${firstName(user?.name ?? "there")}`;

  return (
    <div className="w-full">
      <header className="mb-5">
        <h1 className="page-title text-[26px] sm:text-[28px]" suppressHydrationWarning>
          {greeting}
        </h1>
        <div className="page-accent" />
        <p className="mt-3 text-sm text-brand-muted">Factory position from posted MySQL records. Draft and cancelled documents are excluded.</p>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Current stock">
        <SummaryCard label="Raw plastic stock" value={formatKgQty(dashboard.stock.rawPlasticKg)} hint="Available lots" />
        <SummaryCard label="Dana stock" value={formatKgQty(dashboard.stock.danaKg)} hint="Manufactured and purchased" />
        <SummaryCard label="Finished bags" value={formatKgQty(dashboard.stock.finishedKg)} hint="Available finished goods" />
        <SummaryCard label="Waste stock" value={formatKgQty(dashboard.stock.wasteKg)} hint="Recorded waste lots" />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Financial totals">
        <SummaryCard label="Total sales" value={formatPkr(dashboard.finance.totalSales)} hint="Posted invoices" />
        <SummaryCard label="Total purchases" value={formatPkr(dashboard.finance.totalPurchases)} hint="Posted plastic and dana purchases" />
        <SummaryCard label="Expenses" value={formatPkr(dashboard.finance.expenses)} hint="Posted expense documents" />
        <SummaryCard
          label="Production this month"
          value={formatKgQty(dashboard.production.danaKgThisMonth + dashboard.production.bagKgThisMonth)}
          hint={`Dana ${formatKgQty(dashboard.production.danaKgThisMonth)} · Bags ${formatKgQty(dashboard.production.bagKgThisMonth)}`}
        />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="section-title">Today’s dana production</h2>
            <Link href="/dana/production" className="text-xs font-semibold text-brand-emerald hover:underline">
              Open production
            </Link>
          </div>
          {dashboard.danaToday ? (
            <ProductionStats production={dashboard.danaToday} />
          ) : (
            <EmptyState
              compact
              title="No production records yet"
              description="Create your first dana production entry to see today’s output here."
              action={
                <Button href="/dana/production/new" size="sm">
                  New dana batch
                </Button>
              }
            />
          )}
        </article>

        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="section-title">Outstanding balances</h2>
            <Link href="/people/khata" className="text-xs font-semibold text-brand-emerald hover:underline">
              Open khata
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-lg border border-brand-border px-4 py-3">
              <p className="text-sm text-brand-muted">Supplier payable</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-brand-text">{formatPkr(dashboard.finance.supplierPayable)}</p>
              <p className="mt-1 text-xs text-brand-muted">
                {dashboard.finance.supplierCount} supplier{dashboard.finance.supplierCount === 1 ? "" : "s"} with outstanding
              </p>
              <Link href="/purchases" className="mt-2 inline-block text-xs font-semibold text-brand-emerald hover:underline">
                View purchases
              </Link>
            </div>
            <div className="rounded-lg border border-brand-border px-4 py-3">
              <p className="text-sm text-brand-muted">Customer receivable</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-brand-text">{formatPkr(dashboard.finance.customerReceivable)}</p>
              <p className="mt-1 text-xs text-brand-muted">
                {dashboard.finance.customerCount} customer{dashboard.finance.customerCount === 1 ? "" : "s"} with outstanding
              </p>
              <Link href="/sales/invoices" className="mt-2 inline-block text-xs font-semibold text-brand-emerald hover:underline">
                View invoices
              </Link>
            </div>
          </div>
        </article>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="section-title">Hall-wise bag production</h2>
            <span className="text-xs text-brand-muted">This month</span>
          </div>
          {dashboard.hallsThisMonth.length > 0 ? (
            <HallChart halls={dashboard.hallsThisMonth} />
          ) : (
            <EmptyState
              compact
              title="No bag production this month"
              description="Create your first bag production entry to see hall totals."
              action={
                <Button href="/bags/production/new" size="sm" variant="outline">
                  New bag batch
                </Button>
              }
            />
          )}
        </article>

        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <h2 className="section-title mb-3">Common operations</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-2 rounded-lg border border-brand-border bg-white px-3 py-2.5 text-sm font-medium text-brand-text hover:border-brand-emerald hover:bg-[#f0fdfa]"
                >
                  <Icon className="h-4 w-4 shrink-0 text-brand-emerald" aria-hidden />
                  {action.label}
                </Link>
              );
            })}
          </div>
        </article>
      </section>

      <article className="mt-4 rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="section-title">Recent posted activity</h2>
          <Link href="/reports" className="text-xs font-semibold text-brand-emerald hover:underline">
            Reports
          </Link>
        </div>
        {dashboard.activity.length === 0 ? (
          <EmptyState compact title="No posted transactions" description="Posted receipts, production, sales, and expenses will appear here." />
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
