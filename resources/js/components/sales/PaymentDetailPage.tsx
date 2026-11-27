"use client";

import { useState } from "react";
import { Link } from "@inertiajs/react";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  ConfirmationDialog,
  DetailGrid,
  DetailPanel,
  OutlineButton,
  StatusBadge,
  Table,
  useToast,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function PaymentDetailPage({ paymentId }: { paymentId: string }) {
  const toast = useToast();
  const { paymentById, personById, state, cancelPaymentDocument, persistenceNote } = useFactoryStore();
  const payment = paymentById(paymentId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!payment) {
    return (
      <DetailPage title="Payment not found" breadcrumbs={[{ label: "Payments", href: "/sales/payments" }]}>
        <OutlineButton href="/sales/payments">Back</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(payment.personId);
  const khata = state.khata.filter((entry) => entry.referenceType === "payment_doc" && entry.referenceId === payment.id);

  const targetLabel = (type: string, id: string) => {
    if (type === "sales_invoice") return state.salesInvoices.find((entry) => entry.id === id)?.number ?? id;
    if (type === "plastic_receipt") return state.receipts.find((entry) => entry.id === id)?.number ?? id;
    return state.danaPurchases.find((entry) => entry.id === id)?.number ?? id;
  };

  const targetHref = (type: string, id: string) => {
    if (type === "sales_invoice") return `/sales/invoices/${id}`;
    if (type === "plastic_receipt") return `/raw-material/receiving/${id}`;
    return `/dana/purchases/${id}`;
  };

  return (
    <>
      <DetailPage
        title={payment.number}
        description="Single Khata posting with optional document allocations."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payments", href: "/sales/payments" },
          { label: payment.number },
        ]}
        meta={<StatusBadge status={payment.status} />}
        actions={
          payment.status !== "cancelled" ? (
            <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
              Cancel payment
            </OutlineButton>
          ) : null
        }
      >
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Summary">
            <DetailGrid
              items={[
                { label: "Date", value: payment.date },
                {
                  label: "Person",
                  value: person ? (
                    <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">
                      {person.name}
                    </Link>
                  ) : (
                    "—"
                  ),
                },
                { label: "Direction", value: payment.direction === "in" ? "Receipt in" : "Payment out" },
                { label: "Amount", value: formatRs(payment.amount) },
                { label: "Method", value: payment.method },
                { label: "Reference", value: payment.reference || "—" },
                { label: "Unallocated", value: formatRs(payment.unallocatedAmount) },
                { label: "Notes", value: payment.notes || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Allocations">
            {payment.allocations.length ? (
              <Table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.allocations.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <Link href={targetHref(line.targetType, line.targetId)} className="text-brand-emerald hover:underline">
                          {targetLabel(line.targetType, line.targetId)}
                        </Link>
                      </td>
                      <td className="text-right">{formatRs(line.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-brand-muted">No allocations — full amount sits unallocated on Khata.</p>
            )}
          </DetailPanel>
          <DetailPanel title="Khata row">
            {khata.length ? (
              <ul className="space-y-1 text-sm">
                {khata.map((entry) => (
                  <li key={entry.id}>
                    {entry.type}: {formatRs(entry.amount)} — {entry.note}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">No Khata row until posted.</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this payment?"
        description="Reverses the single Khata row and rolls back allocations on linked documents."
        confirmLabel="Cancel payment"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelPaymentDocument(payment.id);
          if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
          else toast.push({ tone: "success", title: "Payment cancelled" });
        }}
      />
    </>
  );
}
