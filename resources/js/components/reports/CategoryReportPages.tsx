"use client";

import { ListingPage } from "@/components/patterns/ListingPage";
import { ReportCardSection } from "@/components/reports/reportCardLink";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { t } from "@/lib/labels";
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
      description={description}
      breadcrumbs={[{ label: t("reports"), href: "/reports" }, { label: title }]}
      actions={<OutlineButton href="/reports">{t("allReports")}</OutlineButton>}
      summaries={<SummaryCard label={t("reportsInGroup")} value={String(cards.length)} />}
    >
      <ReportCardSection title={section} cards={cards} />
    </ListingPage>
  );
}

export function StockReportsPage() {
  return (
    <GroupPage
      title={t("stockReports")}
      description={t("stockReportsHelp")}
      group="stock"
      section="Stock"
    />
  );
}

export function ProductionReportsPage() {
  return (
    <GroupPage
      title={t("productionReports")}
      description={t("productionReportsHelp")}
      group="production"
      section="Production"
    />
  );
}

export function FinancialReportsPage() {
  return (
    <GroupPage
      title={t("financialReports")}
      description={t("financialReportsHelp")}
      group="financial"
      section="Financial"
    />
  );
}
