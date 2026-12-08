"use client";

import { ListingPage } from "@/components/patterns/ListingPage";
import { ReportCardSection } from "@/components/reports/reportCardLink";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { REPORT_CARDS, type ReportCard } from "@/reports/catalog";

function GroupPage({
  title,
  description,
  group,
  section,
}: {
  title: string;
  description: string;
  group: ReportCard["group"];
  section: "Stock" | "Production" | "Financial";
}) {
  const cards = REPORT_CARDS.filter((card) => card.group === group);

  return (
    <ListingPage
      title={title}
      description={`${description} Figures come from posted MySQL records.`}
      breadcrumbs={[{ label: "Reports", href: "/reports" }, { label: title }]}
      actions={<OutlineButton href="/reports">All reports</OutlineButton>}
      summaries={<SummaryCard label="Reports in group" value={String(cards.length)} />}
    >
      <ReportCardSection title={section} cards={cards} />
    </ListingPage>
  );
}

export function StockReportsPage() {
  return (
    <GroupPage
      title="Stock Reports"
      description="Raw plastic, supplier-wise plastic, Dana stock, finished goods, and production scrap."
      group="stock"
      section="Stock"
    />
  );
}

export function ProductionReportsPage() {
  return (
    <GroupPage
      title="Production Reports"
      description="Dana and bag production summaries from posted batches."
      group="production"
      section="Production"
    />
  );
}

export function FinancialReportsPage() {
  return (
    <GroupPage
      title="Financial Reports"
      description="Profit & loss, sales, khata, payroll, and expenses from posted MySQL records."
      group="financial"
      section="Financial"
    />
  );
}
