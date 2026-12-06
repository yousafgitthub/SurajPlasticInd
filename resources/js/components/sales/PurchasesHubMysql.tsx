import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { OutlineButton, SummaryCard, Table } from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";

type PurchaseRow = {
  id: number;
  number: string;
  personName: string;
  totalKg: number;
  outstandingAmount: number;
};

type Props = {
  receipts: PurchaseRow[];
  danaPurchases: PurchaseRow[];
  summaries: {
    receiptCount: number;
    danaCount: number;
    plasticOutstanding: number;
    danaOutstanding: number;
  };
};

export function PurchasesHubMysql({ receipts, danaPurchases, summaries }: Props) {
  return (
    <ListingPage
      title="Purchases"
      description="Supplier purchases from Plastic Receiving and Dana Purchases in MySQL. This hub links them — it does not create a second purchase or ledger module."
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
          <SummaryCard label="Plastic receipts" value={String(summaries.receiptCount)} />
          <SummaryCard label="Dana purchases" value={String(summaries.danaCount)} tone="blue" />
          <SummaryCard label="Open plastic payable" value={formatRs(summaries.plasticOutstanding)} tone="danger" />
          <SummaryCard label="Open Dana payable" value={formatRs(summaries.danaOutstanding)} tone="warning" />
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
              {receipts.map((receipt) => (
                <tr key={receipt.id}>
                  <td>
                    <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
                      {receipt.number}
                    </Link>
                  </td>
                  <td>{receipt.personName}</td>
                  <td className="text-right">{formatKg(receipt.totalKg)}</td>
                  <td className="text-right">{formatRs(receipt.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!receipts.length ? <p className="text-sm text-brand-muted">No posted plastic receipts.</p> : null}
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
              {danaPurchases.map((purchase) => (
                <tr key={purchase.id}>
                  <td>
                    <Link href={`/dana/purchases/${purchase.id}`} className="text-brand-emerald hover:underline">
                      {purchase.number}
                    </Link>
                  </td>
                  <td>{purchase.personName}</td>
                  <td className="text-right">{formatKg(purchase.totalKg)}</td>
                  <td className="text-right">{formatRs(purchase.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!danaPurchases.length ? <p className="text-sm text-brand-muted">No posted Dana purchases.</p> : null}
        </section>
      </div>
    </ListingPage>
  );
}
