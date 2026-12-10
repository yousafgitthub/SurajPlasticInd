"use client";

import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { REPORT_CARDS } from "@/reports/catalog";
import { ReportCardSection } from "@/components/reports/reportCardLink";

export function ReportsHubPage() {
  const stock = REPORT_CARDS.filter((card) => card.group === "stock");
  const production = REPORT_CARDS.filter((card) => card.group === "production");
  const financial = REPORT_CARDS.filter((card) => card.group === "financial");

  return (
    <ListingPage
      title="Reports"
      description="Stock, production, and financial reports from posted factory documents."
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
      <div className="space-y-4">
        <ReportCardSection title="Stock" cards={stock} />
        <ReportCardSection title="Production" cards={production} />
        <ReportCardSection title="Financial" cards={financial} />
      </div>
    </ListingPage>
  );
}
