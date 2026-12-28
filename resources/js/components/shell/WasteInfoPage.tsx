import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";
import { t } from "@/lib/labels";

export function WasteInfoPage({ title }: { title: "Waste Register" | "Waste Stock" }) {
  const pageTitle = title === "Waste Register" ? t("wasteRegister") : t("wasteStock");

  return (
    <ListingPage
      title={pageTitle}
      description={t("wasteInfoHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("wasteManagement") }, { label: pageTitle }]}
      actions={<OutlineButton href="/reports/waste">{t("openScrapReport")}</OutlineButton>}
      summaries={
        <>
          <SummaryCard label={t("source")} value={t("confirmedProduction")} />
          <SummaryCard label={t("wasteStock")} value={t("notIncluded")} tone="warning" />
        </>
      }
    >
      <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
        <p className="text-sm text-brand-text">
          {t("wasteInfoBody")}{" "}
          <Link href="/reports/waste" className="text-brand-emerald hover:underline">
            {t("productionScrapReport")}
          </Link>
          {t("wasteInfoBodyEnd")}
        </p>
      </section>
    </ListingPage>
  );
}
