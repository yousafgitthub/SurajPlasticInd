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

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const toast = useToast();
  const { orderById, personById, state, cancelCustomerOrder, persistenceNote } = useFactoryStore();
  const order = orderById(orderId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!order) {
    return (
      <DetailPage title="Order not found" breadcrumbs={[{ label: "Orders", href: "/sales/orders" }]}>
        <OutlineButton href="/sales/orders">Back</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(order.personId);
  const invoices = state.salesInvoices.filter((invoice) => invoice.orderId === order.id);

  return (
    <>
      <DetailPage
        title={order.number}
        description="Commercial order — material stock moves only via linked sales invoices."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Customer Orders", href: "/sales/orders" },
          { label: order.number },
        ]}
        meta={<StatusBadge status={order.status} />}
        actions={
          <>
            {order.status === "draft" ? <PrimaryButton href={`/sales/orders/${order.id}/edit`}>Edit</PrimaryButton> : null}
            {order.status === "posted" ? (
              <PrimaryButton href={`/sales/invoices/new?order=${order.id}`}>Create invoice</PrimaryButton>
            ) : null}
            {order.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>Cancel order</OutlineButton>
            ) : null}
          </>
        }
      >
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Summary">
            <DetailGrid
              items={[
                { label: "Date", value: order.date },
                {
                  label: "Customer",
                  value: person ? (
                    <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">{person.name}</Link>
                  ) : "—",
                },
                { label: "Total KG", value: `${formatKg(order.totalKg)} KG` },
                { label: "Subtotal", value: formatRs(order.subtotal) },
                { label: "Discount", value: formatRs(order.discount) },
                { label: "Total", value: formatRs(order.totalAmount) },
                { label: "Fulfilment", value: <StatusBadge status={order.fulfilmentStatus} /> },
                { label: "Payment", value: <StatusBadge status={order.paymentStatus} /> },
                { label: "Notes", value: order.notes || "—" },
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
                {order.lines.map((line) => (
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
          <DetailPanel title="Linked invoices">
            {invoices.length ? (
              <ul className="space-y-1 text-sm">
                {invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link href={`/sales/invoices/${invoice.id}`} className="text-brand-emerald hover:underline">{invoice.number}</Link>
                    {" · "}{formatRs(invoice.totalAmount)} · {invoice.status}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">No invoices yet.</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this order?"
        description="Linked invoices must be cancelled first."
        confirmLabel="Cancel order"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelCustomerOrder(order.id);
          if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
          else toast.push({ tone: "success", title: "Order cancelled" });
        }}
      />
    </>
  );
}
