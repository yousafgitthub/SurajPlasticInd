import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard } from "@/components/ui";

export function WasteInfoPage({ title }: { title: "Waste Register" | "Waste Stock" }) {
  return (
    <ListingPage
      title={title}
      description="A separate waste stock register is not built. Production scrap already lives on posted Dana and bag batches in MySQL."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Waste Management" }, { label: title }]}
      actions={<OutlineButton href="/reports/waste">Open scrap report</OutlineButton>}
      summaries={
        <>
          <SummaryCard label="Source" value="MySQL production" />
          <SummaryCard label="Register" value="Not built" tone="warning" />
        </>
      }
    >
      <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
        <p className="text-sm text-brand-text">
          Scrap kilograms are recorded when Dana or bag production is posted. They appear on the{" "}
          <Link href="/reports/waste" className="text-brand-emerald hover:underline">
            production scrap report
          </Link>
          . This page does not store a second waste ledger in the browser.
        </p>
      </section>
    </ListingPage>
  );
}
