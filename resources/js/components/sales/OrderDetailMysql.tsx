import { useState } from "react";
import { Link, router } from "@inertiajs/react";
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
import { approxBagsFromKg } from "@/lib/bagQuantity";
import { formatKg, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { OrderDetail } from "./salesMysqlTypes";

export function OrderDetailMysql({ order }: { order: OrderDetail }) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const remainingKg = order.remainingKg ?? 0;
  const invoicedKg = order.invoicedKg ?? 0;
  const invoices = order.invoices ?? [];

  return (
    <>
      <DetailPage
        title={order.number}
        description="Customer order. Finished stock is not reserved until an invoice is posted."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Orders", href: "/sales/orders" },
          { label: order.number },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status as "draft" | "posted" | "cancelled"} />
            <StatusBadge status={order.fulfilmentStatus} label={order.fulfilmentLabel ?? order.fulfilmentStatus} />
          </div>
        }
        actions={
          <>
            {order.status === "draft" ? <PrimaryButton href={`/sales/orders/${order.id}/edit`}>Edit draft</PrimaryButton> : null}
            {order.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/sales/orders/${order.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.order === "string" ? errors.order : "Post failed." }),
                  })
                }
              >
                Post
              </PrimaryButton>
            ) : null}
            {order.canInvoice ? (
              <PrimaryButton href={`/sales/invoices/new?order=${order.id}`}>Create Sales Invoice</PrimaryButton>
            ) : null}
            {order.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel order
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Order information">
            <DetailGrid
              items={[
                { label: "Order number", value: order.number },
                { label: "Customer", value: order.personName ?? "—" },
                { label: "Order date", value: order.date },
                { label: "Expected delivery", value: order.expectedDeliveryDate || "—" },
                { label: "Order status", value: <StatusBadge status={order.fulfilmentStatus} label={order.fulfilmentLabel ?? order.fulfilmentStatus} /> },
                { label: "Original amount", value: formatPkr(order.totalAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Quantity summary">
            <DetailGrid
              items={[
                { label: "Total ordered KG", value: `${formatKg(order.totalKg)} KG` },
                { label: "Total invoiced KG", value: `${formatKg(invoicedKg)} KG` },
                { label: "Remaining KG", value: `${formatKg(remainingKg)} KG` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Products">
            <Table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-right">Ordered KG</th>
                  <th className="text-right">Invoiced KG</th>
                  <th className="text-right">Remaining KG</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.id ?? `${line.productId}-${line.qtyKg}`}>
                    <td>
                      <span className="block text-xs text-brand-muted">
                        {line.productTypeLabel ?? (line.lineType === "dana" ? "Dana" : "Finished Bags")}
                      </span>
                      {line.productName}
                    </td>
                    <td className="text-right tabular-nums">
                      {formatKg(line.qtyKg)}
                      {(() => {
                        const bags = approxBagsFromKg(line.qtyKg, line.kgPerBag);
                        return bags ? <span className="block text-xs text-brand-muted">{bags.text}</span> : null;
                      })()}
                    </td>
                    <td className="text-right tabular-nums">{formatKg(line.invoicedKg ?? 0)}</td>
                    <td className="text-right tabular-nums">{formatKg(line.remainingKg ?? Math.max(line.qtyKg - (line.invoicedKg ?? 0), 0))}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.ratePerKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.amount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title="Invoice history">
            {invoices.length === 0 ? (
              <p className="text-sm text-brand-muted">No sales invoices have been created from this order.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th className="text-right">Quantity</th>
                    <th className="text-right">Amount</th>
                    <th>Payment status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>
                        <Link href={`/sales/invoices/${invoice.id}`} className="font-semibold text-brand-emerald hover:underline">
                          {invoice.number}
                        </Link>
                      </td>
                      <td>{invoice.date}</td>
                      <td className="text-right tabular-nums">{formatKg(invoice.qtyKg)} KG</td>
                      <td className="text-right tabular-nums">{formatPkr(invoice.amount)}</td>
                      <td>
                        <StatusBadge status={invoice.paymentStatus} label={invoice.paymentLabel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this order?"
        description="Related sales invoices must be cancelled first. Orders do not reverse stock."
        confirmLabel="Cancel order"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/orders/${order.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.order === "string" ? errors.order : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
