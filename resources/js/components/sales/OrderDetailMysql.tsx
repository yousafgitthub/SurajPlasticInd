import { useState } from "react";
import { router } from "@inertiajs/react";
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
import { formatKg, formatPkr } from "@/lib/format";
import type { OrderDetail } from "./salesMysqlTypes";

export function OrderDetailMysql({ order }: { order: OrderDetail }) {
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);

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
        meta={<StatusBadge status={order.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {order.status === "draft" ? <PrimaryButton href={`/sales/orders/${order.id}/edit`}>Edit draft</PrimaryButton> : null}
            {order.status === "draft" ? (
              <PrimaryButton
                type="button"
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
            {order.status === "posted" ? (
              <PrimaryButton href={`/sales/invoices/new?order=${order.id}`}>Create invoice</PrimaryButton>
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
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: order.date },
                { label: "Customer", value: order.personName ?? "—" },
                { label: "Fulfilment", value: order.fulfilmentStatus },
                { label: "Payment", value: order.paymentStatus },
                { label: "Notes", value: order.notes || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Totals">
            <DetailGrid
              items={[
                { label: "KG", value: `${formatKg(order.totalKg)} KG` },
                { label: "Subtotal", value: formatPkr(order.subtotal) },
                { label: "Discount", value: formatPkr(order.discount) },
                { label: "Total", value: formatPkr(order.totalAmount) },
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
                  <tr key={line.id ?? `${line.productId}-${line.qtyKg}`}>
                    <td>{line.productName}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.ratePerKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.amount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this order?"
        description="Related sales invoices must be cancelled first. Orders do not reverse stock."
        confirmLabel="Cancel order"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          router.post(`/sales/orders/${order.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.order === "string" ? errors.order : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
