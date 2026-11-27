"use client";

import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard, Table } from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

/** Phase 8 purchase visibility — reuses Phase 4/5 purchase documents; does not duplicate posting. */
export function PurchasesHubPage() {
  const { state, personById, persistenceNote } = useFactoryStore();
  const plastic = state.receipts.filter((receipt) => receipt.status === "posted").slice(0, 8);
  const dana = state.danaPurchases.filter((purchase) => purchase.status === "posted").slice(0, 8);

  return (
    <ListingPage
      title="Purchases"
      description="Supplier purchases already live in Plastic Receiving and Dana Purchases. This hub links them — it does not create a second purchase or ledger module."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales & Purchases" },
        { label: "Purchases" },
      ]}
      actions={
        <>
          <OutlineButton href="/raw-material/receiving/new">New plastic receipt</OutlineButton>
          <OutlineButton href="/dana/purchases/new">New Dana purchase</OutlineButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label="Plastic receipts" value={String(state.receipts.length)} hint={persistenceNote} />
          <SummaryCard label="Dana purchases" value={String(state.danaPurchases.length)} tone="blue" />
          <SummaryCard
            label="Open plastic payable"
            value={formatRs(
              state.receipts
                .filter((receipt) => receipt.status === "posted")
                .reduce((sum, receipt) => sum + receipt.outstandingAmount, 0),
            )}
            tone="danger"
          />
          <SummaryCard
            label="Open Dana payable"
            value={formatRs(
              state.danaPurchases
                .filter((purchase) => purchase.status === "posted")
                .reduce((sum, purchase) => sum + purchase.outstandingAmount, 0),
            )}
            tone="warning"
          />
        </>
      }
    >
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Recent plastic receiving</h2>
            <Link href="/raw-material/receiving" className="text-sm text-brand-emerald hover:underline">
              Open module
            </Link>
          </div>
          <Table>
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Supplier</th>
                <th className="text-right">KG</th>
                <th className="text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {plastic.map((receipt) => (
                <tr key={receipt.id}>
                  <td>
                    <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
                      {receipt.number}
                    </Link>
                  </td>
                  <td>{personById(receipt.personId)?.name ?? "—"}</td>
                  <td className="text-right">{formatKg(receipt.totalKg)}</td>
                  <td className="text-right">{formatRs(receipt.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!plastic.length ? <p className="text-sm text-brand-muted">No posted plastic receipts.</p> : null}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Recent Dana purchases</h2>
            <Link href="/dana/purchases" className="text-sm text-brand-emerald hover:underline">
              Open module
            </Link>
          </div>
          <Table>
            <thead>
              <tr>
                <th>Purchase</th>
                <th>Supplier</th>
                <th className="text-right">KG</th>
                <th className="text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {dana.map((purchase) => (
                <tr key={purchase.id}>
                  <td>
                    <Link href={`/dana/purchases/${purchase.id}`} className="text-brand-emerald hover:underline">
                      {purchase.number}
                    </Link>
                  </td>
                  <td>{personById(purchase.personId)?.name ?? "—"}</td>
                  <td className="text-right">{formatKg(purchase.totalKg)}</td>
                  <td className="text-right">{formatRs(purchase.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!dana.length ? <p className="text-sm text-brand-muted">No posted Dana purchases.</p> : null}
        </section>
      </div>
    </ListingPage>
  );
}
