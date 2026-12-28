"use client";

import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { REPORT_CARDS } from "@/reports/catalog";
import { ReportCardSection } from "@/components/reports/reportCardLink";
import { t } from "@/lib/labels";

export function ReportsHubPage() {
  const stock = REPORT_CARDS.filter((card) => card.group === "stock");
  const production = REPORT_CARDS.filter((card) => card.group === "production");
  const financial = REPORT_CARDS.filter((card) => card.group === "financial");

  return (
    <ListingPage
      title={t("reports")}
      description={t("reportsHelp")}
      breadcrumbs={[{ label: t("reports") }]}
      actions={
        <>
          <OutlineButton href="/reports/stock">{t("stockReports")}</OutlineButton>
          <OutlineButton href="/reports/production">{t("productionReports")}</OutlineButton>
          <OutlineButton href="/reports/financial">{t("financialReports")}</OutlineButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label={t("stockReports")} value={String(stock.length)} />
          <SummaryCard label={t("productionReports")} value={String(production.length)} tone="emerald" />
          <SummaryCard label={t("financialReports")} value={String(financial.length)} tone="blue" />
          <SummaryCard label={t("total")} value={String(REPORT_CARDS.length)} tone="warning" />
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
