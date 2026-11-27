"use client";

import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { REPORT_CARDS, type ReportCard } from "@/reports/catalog";
import { useFactoryStore } from "@/store/FactoryStore";

function GroupPage({
  title,
  description,
  group,
}: {
  title: string;
  description: string;
  group: ReportCard["group"];
}) {
  const { persistenceNote } = useFactoryStore();
  const cards = REPORT_CARDS.filter((card) => card.group === group);

  return (
    <ListingPage
      title={title}
      description={`${description} ${persistenceNote}`}
      breadcrumbs={[{ label: "Reports", href: "/reports" }, { label: title }]}
      actions={<OutlineButton href="/reports">All reports</OutlineButton>}
      summaries={<SummaryCard label="Reports in group" value={String(cards.length)} />}
    >
      <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.id}
              href={card.href}
              className="block rounded-xl border border-brand-border bg-[#f8fafc] p-4 transition hover:border-brand-emerald hover:bg-white"
            >
              <p className="font-semibold text-brand-text">{card.title}</p>
              <p className="mt-1 text-sm leading-5 text-brand-muted">{card.description}</p>
              {card.limited ? (
                <p className="mt-2 text-xs font-medium text-amber-700">
                  Limited data — Phase 6 waste stock not built
                </p>
              ) : null}
            </Link>
          ))}
        </div>
      </section>
    </ListingPage>
  );
}

export function StockReportsPage() {
  return (
    <GroupPage
      title="Stock Reports"
      description="Raw plastic, supplier-wise plastic, Dana stock, finished goods, and production scrap."
      group="stock"
    />
  );
}

export function ProductionReportsPage() {
  return (
    <GroupPage
      title="Production Reports"
      description="Dana and bag production summaries from posted batches."
      group="production"
    />
  );
}

export function FinancialReportsPage() {
  return (
    <GroupPage
      title="Financial Reports"
      description="Khata, payroll, expenses, and operational money totals. Not labeled as profit."
      group="financial"
    />
  );
}
