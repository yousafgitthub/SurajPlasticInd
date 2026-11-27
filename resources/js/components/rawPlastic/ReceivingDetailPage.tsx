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
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import { categoryName } from "@/rawPlastic/utils";

export function ReceivingDetailPage({ receiptId }: { receiptId: string }) {
  const toast = useToast();
  const { receiptById, personById, state, cancelReceipt, persistenceNote } = useFactoryStore();
  const receipt = receiptById(receiptId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!receipt) {
    return (
      <DetailPage title="Receipt not found" breadcrumbs={[{ label: "Home", href: "/" }, { label: "Plastic Receiving", href: "/raw-material/receiving" }]}>
        <OutlineButton href="/raw-material/receiving">Back to list</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(receipt.personId);
  const lots = state.lots.filter((lot) => lot.sourceReceiptId === receipt.id && lot.availableKg > 0);
  const sortings = state.sortings.filter((batch) => batch.sourceReceiptId === receipt.id);
  const khata = state.khata.filter((entry) => entry.referenceId === receipt.id);

  return (
    <>
      <DetailPage
        title={receipt.number}
        description="Receipt, stock lots, and Khata entries from this document."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Plastic Receiving", href: "/raw-material/receiving" },
          { label: receipt.number },
        ]}
        meta={<StatusBadge status={receipt.status} />}
        actions={
          <>
            {receipt.status === "draft" ? (
              <PrimaryButton href={`/raw-material/receiving/${receipt.id}/edit`}>Edit draft</PrimaryButton>
            ) : null}
            {receipt.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel receipt
              </OutlineButton>
            ) : null}
            <OutlineButton href="/raw-material/sorting">Go to sorting</OutlineButton>
          </>
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <DetailPanel title="Summary">
          <DetailGrid
            items={[
              { label: "Date", value: receipt.date },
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
              { label: "Vehicle / reference", value: receipt.vehicleRef || "—" },
              { label: "Total KG", value: `${formatKg(receipt.totalKg)} KG` },
              { label: "Total value", value: formatRs(receipt.totalAmount) },
              { label: "Paid", value: formatRs(receipt.paidAmount) },
              { label: "Outstanding", value: formatRs(receipt.outstandingAmount) },
              { label: "Notes", value: receipt.notes || "—" },
            ]}
          />
        </DetailPanel>

        <DetailPanel title="Material lines">
          <Table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Color</th>
                <th>State</th>
                <th className="text-right">KG</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {receipt.lines.map((line) => (
                <tr key={line.id}>
                  <td>{categoryName(state.categories, line.categoryId)}</td>
                  <td>{line.color}</td>
                  <td>{line.sortedState}</td>
                  <td className="text-right">{formatKg(line.qtyKg)}</td>
                  <td className="text-right">{formatRs(line.ratePerKg)}</td>
                  <td className="text-right">{formatRs(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DetailPanel>

        <DetailPanel title="Stock lots from this receipt" description="Available KG after later sorting or consumption.">
          {lots.length ? (
            <Table>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Color</th>
                  <th>State</th>
                  <th className="text-right">Available KG</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id}>
                    <td>{categoryName(state.categories, lot.categoryId)}</td>
                    <td>{lot.color}</td>
                    <td>{lot.sortedState}</td>
                    <td className="text-right">{formatKg(lot.availableKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="text-sm text-brand-muted">No open lots. Draft receipts do not create stock until posted.</p>
          )}
        </DetailPanel>

        <DetailPanel title="Sorting batches">
          {sortings.length ? (
            <ul className="space-y-2 text-sm">
              {sortings.map((batch) => (
                <li key={batch.id}>
                  <Link href={`/raw-material/sorting?batch=${batch.id}`} className="font-semibold text-brand-emerald hover:underline">
                    {batch.number}
                  </Link>{" "}
                  · {batch.date} · {formatKg(batch.inputKg)} KG · <StatusBadge status={batch.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-brand-muted">No sorting yet. Receiving and sorting stay separate.</p>
          )}
        </DetailPanel>

        <DetailPanel title="Khata entries" description="Payable and payment from this receipt only. No double posting.">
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
            <p className="text-sm text-brand-muted">No Khata rows until the receipt is posted with an amount.</p>
          )}
        </DetailPanel>
      </DetailPage>

      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this receipt?"
        description="Posted stock and Khata entries from this receipt will be reversed. Related sorting must be cancelled first."
        confirmLabel="Cancel receipt"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          const result = cancelReceipt(receipt.id);
          setConfirmCancel(false);
          if (!result.ok) {
            toast.push({ tone: "danger", title: "Cancel blocked", description: result.errors[0] });
            return;
          }
          toast.push({ tone: "warning", title: "Receipt cancelled", description: receipt.number });
        }}
      />
    </>
  );
}
