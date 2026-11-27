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
import { bagProductName } from "@/bags/utils";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const toast = useToast();
  const { invoiceById, personById, orderById, state, cancelSalesInvoice, persistenceNote } = useFactoryStore();
  const invoice = invoiceById(invoiceId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!invoice) {
    return (
      <DetailPage title="Invoice not found" breadcrumbs={[{ label: "Invoices", href: "/sales/invoices" }]}>
        <OutlineButton href="/sales/invoices">Back</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(invoice.personId);
  const order = invoice.orderId ? orderById(invoice.orderId) : undefined;
  const khata = state.khata.filter((entry) => entry.referenceType === "sales_invoice" && entry.referenceId === invoice.id);
  const payments = state.paymentDocuments.filter(
    (doc) => doc.allocations.some((line) => line.targetType === "sales_invoice" && line.targetId === invoice.id),
  );
  const stockMoves = state.finishedMovements.filter(
    (move) => move.referenceType === "sale" && move.referenceId === invoice.id,
  );

  return (
    <>
      <DetailPage
        title={invoice.number}
        description="Material sale and financial receivable stay linked but separate."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Sales Invoices", href: "/sales/invoices" },
          { label: invoice.number },
        ]}
        meta={<StatusBadge status={invoice.status} />}
        actions={
          <>
            {invoice.status === "draft" ? <PrimaryButton href={`/sales/invoices/${invoice.id}/edit`}>Edit</PrimaryButton> : null}
            {invoice.status === "posted" && invoice.outstandingAmount > 0 ? (
              <PrimaryButton href={`/sales/payments/new?person=${invoice.personId}&invoice=${invoice.id}`}>Record payment</PrimaryButton>
            ) : null}
            {invoice.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>Cancel invoice</OutlineButton>
            ) : null}
          </>
        }
      >
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Summary">
            <DetailGrid
              items={[
                { label: "Date", value: invoice.date },
                {
                  label: "Customer",
                  value: person ? (
                    <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">{person.name}</Link>
                  ) : "—",
                },
                {
                  label: "Order",
                  value: order ? (
                    <Link href={`/sales/orders/${order.id}`} className="text-brand-emerald hover:underline">{order.number}</Link>
                  ) : "—",
                },
                { label: "Total KG", value: `${formatKg(invoice.totalKg)} KG` },
                { label: "Subtotal", value: formatRs(invoice.subtotal) },
                { label: "Discount", value: formatRs(invoice.discount) },
                { label: "Total", value: formatRs(invoice.totalAmount) },
                { label: "Received", value: formatRs(invoice.receivedAmount) },
                { label: "Outstanding", value: formatRs(invoice.outstandingAmount) },
                { label: "Payment", value: <StatusBadge status={invoice.paymentStatus} /> },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Lines">
            <Table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-right">KG</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{bagProductName(state.bagProducts, line.productId)}</td>
                    <td className="text-right">{formatKg(line.qtyKg)}</td>
                    <td className="text-right">{formatRs(line.ratePerKg)}</td>
                    <td className="text-right">{formatRs(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title="Finished stock movements">
            {stockMoves.length ? (
              <ul className="space-y-1 text-sm">
                {stockMoves.map((move) => (
                  <li key={move.id}>{move.note}: {formatKg(move.qtyKg)} KG</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">None until posted.</p>
            )}
          </DetailPanel>
          <DetailPanel title="Khata from this invoice">
            {khata.length ? (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.type}</td>
                      <td>{entry.note}</td>
                      <td className="text-right">{formatRs(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-brand-muted">No ledger rows yet.</p>
            )}
          </DetailPanel>
          <DetailPanel title="Allocated payment documents">
            {payments.length ? (
              <ul className="space-y-1 text-sm">
                {payments.map((doc) => (
                  <li key={doc.id}>
                    <Link href={`/sales/payments/${doc.id}`} className="text-brand-emerald hover:underline">{doc.number}</Link>
                    {" · "}{formatRs(doc.amount)} · {doc.status}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">No separate payment documents.</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this invoice?"
        description="Reverses finished stock and invoice Khata rows. Cancel allocated payment documents first."
        confirmLabel="Cancel invoice"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelSalesInvoice(invoice.id);
          if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
          else toast.push({ tone: "success", title: "Invoice cancelled" });
        }}
      />
    </>
  );
}
