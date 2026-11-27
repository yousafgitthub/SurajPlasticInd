"use client";

import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { REPORT_CARDS } from "@/reports/catalog";
import { useFactoryStore } from "@/store/FactoryStore";

export function ReportsHubPage() {
  const { persistenceNote } = useFactoryStore();
  const stock = REPORT_CARDS.filter((card) => card.group === "stock");
  const production = REPORT_CARDS.filter((card) => card.group === "production");
  const financial = REPORT_CARDS.filter((card) => card.group === "financial");

  return (
    <ListingPage
      title="Reports"
      description={`Factory reports from live workspace records. ${persistenceNote}`}
      breadcrumbs={[{ label: "Reports" }]}
      actions={
        <>
          <OutlineButton href="/reports/stock">Stock reports</OutlineButton>
          <OutlineButton href="/reports/production">Production reports</OutlineButton>
          <OutlineButton href="/reports/financial">Financial reports</OutlineButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label="Stock reports" value={String(stock.length)} />
          <SummaryCard label="Production reports" value={String(production.length)} tone="emerald" />
          <SummaryCard label="Financial reports" value={String(financial.length)} tone="blue" />
          <SummaryCard label="Total" value={String(REPORT_CARDS.length)} tone="warning" />
        </>
      }
    >
      <ReportGroup title="Stock" cards={stock} />
      <ReportGroup title="Production" cards={production} />
      <ReportGroup title="Financial" cards={financial} />
    </ListingPage>
  );
}

function ReportGroup({
  title,
  cards,
}: {
  title: string;
  cards: typeof REPORT_CARDS;
}) {
  return (
    <section className="mb-4 rounded-xl border border-brand-border bg-white p-4 shadow-card">
      <h2 className="mb-3 text-sm font-semibold text-brand-text">{title}</h2>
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
              <p className="mt-2 text-xs font-medium text-amber-700">Limited data — Phase 6 waste stock not built</p>
            ) : null}
          </Link>
        ))}
      </div>
    </section>
  );
}
