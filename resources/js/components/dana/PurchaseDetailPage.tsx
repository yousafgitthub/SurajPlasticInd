"use client";

import { useState } from "react";
import { Link } from "@inertiajs/react";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  ConfirmationDialog,
  DetailGrid,
  DetailPanel,
  OutlineButton,
  PrimaryButton,
  StatusBadge,
  Table,
  useToast,
} from "@/components/ui";
import { danaCategoryName } from "@/dana/utils";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function PurchaseDetailPage({ purchaseId }: { purchaseId: string }) {
  const toast = useToast();
  const { danaPurchaseById, personById, state, cancelDanaPurchase, persistenceNote } = useFactoryStore();
  const purchase = danaPurchaseById(purchaseId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!purchase) {
    return (
      <DetailPage
        title="Purchase not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
        ]}
      >
        <OutlineButton href="/dana/purchases">Back to list</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(purchase.personId);
  const khata = state.khata.filter((entry) => entry.referenceType === "dana_purchase" && entry.referenceId === purchase.id);
  const lots = state.danaLots.filter((lot) => lot.sourcePurchaseId === purchase.id && lot.availableKg > 0);

  return (
    <>
      <DetailPage
        title={purchase.number}
        description="Purchased Dana lines, stock lots, and Khata entries for this document."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
          { label: purchase.number },
        ]}
        meta={<StatusBadge status={purchase.status} />}
        actions={
          <>
            {purchase.status === "draft" ? (
              <PrimaryButton href={`/dana/purchases/${purchase.id}/edit`}>Edit draft</PrimaryButton>
            ) : null}
            {purchase.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel purchase
              </OutlineButton>
            ) : null}
            <OutlineButton href="/dana/inventory">Dana inventory</OutlineButton>
          </>
        }
      >
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Summary">
            <DetailGrid
              items={[
                { label: "Date", value: purchase.date },
                {
                  label: "Supplier",
                  value: person ? (
                    <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">
                      {person.name}
                    </Link>
                  ) : (
                    "—"
                  ),
                },
                { label: "Total KG", value: `${formatKg(purchase.totalKg)} KG` },
                { label: "Total amount", value: formatRs(purchase.totalAmount) },
                { label: "Paid", value: formatRs(purchase.paidAmount) },
                { label: "Outstanding", value: formatRs(purchase.outstandingAmount) },
                { label: "Notes", value: purchase.notes || "—" },
              ]}
            />
          </DetailPanel>

          <DetailPanel title="Lines">
            <Table>
              <thead>
                <tr>
                  <th>Dana type</th>
                  <th>Color</th>
                  <th className="text-right">KG</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {purchase.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{danaCategoryName(state.danaCategories, line.categoryId)}</td>
                    <td>{line.color}</td>
                    <td className="text-right">{formatKg(line.qtyKg)}</td>
                    <td className="text-right">{formatRs(line.ratePerKg)}</td>
                    <td className="text-right">{formatRs(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>

          <DetailPanel title="Purchased stock lots">
            {lots.length ? (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Color</th>
                    <th className="text-right">Available KG</th>
                    <th className="text-right">Avg rate</th>
                  </tr>
                </thead>
                <tbody>
                  {lots.map((lot) => (
                    <tr key={lot.id}>
                      <td>{danaCategoryName(state.danaCategories, lot.categoryId)}</td>
                      <td>{lot.color}</td>
                      <td className="text-right">{formatKg(lot.availableKg)}</td>
                      <td className="text-right">{formatRs(lot.avgRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-brand-muted">No open purchased lots (draft or fully used).</p>
            )}
          </DetailPanel>

          <DetailPanel title="Khata entries">
            {khata.length ? (
              <Table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.date}</td>
                      <td>{entry.type}</td>
                      <td>{entry.note}</td>
                      <td className="text-right">{formatRs(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-brand-muted">No ledger rows until the purchase is posted.</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>

      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this Dana purchase?"
        description="Purchased stock and Khata rows for this document will reverse."
        confirmLabel="Cancel purchase"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelDanaPurchase(purchase.id);
          if (!result.ok) {
            toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
            return;
          }
          toast.push({ tone: "success", title: "Purchase cancelled", description: persistenceNote });
        }}
      />
    </>
  );
}
