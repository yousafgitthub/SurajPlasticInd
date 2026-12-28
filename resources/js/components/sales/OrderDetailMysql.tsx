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
import { formatDisplayDate, formatKg, formatPkr } from "@/lib/format"; 
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { t } from "@/lib/labels";
import { salesProductTypeLabel, uiErrorMessage } from "@/lib/systemMessages";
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
        description={t("orderDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("orders"), href: "/sales/orders" },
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
            {order.status === "draft" ? <PrimaryButton href={`/sales/orders/${order.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {order.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/sales/orders/${order.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.order === "string" ? uiErrorMessage(errors.order, t("couldNotSaveOrder")) : t("couldNotSaveOrder") }),
                  })
                }
              >
                {t("confirmOrder")}
              </PrimaryButton>
            ) : null}
            {order.canInvoice ? (
              <PrimaryButton href={`/sales/invoices/new?order=${order.id}`}>{t("createSalesInvoice")}</PrimaryButton>
            ) : null}
            {order.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelOrder")}
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("orderInformation")}>
            <DetailGrid
              items={[
                { label: t("order"), value: order.number },
                { label: t("customer"), value: order.personName ?? "—" },
                { label: t("orderDate"), value: formatDisplayDate(order.date) },
                { label: t("expectedDelivery"), value: order.expectedDeliveryDate ? formatDisplayDate(order.expectedDeliveryDate) : "—" },
                { label: t("orderStatus"), value: <StatusBadge status={order.fulfilmentStatus} label={order.fulfilmentLabel ?? order.fulfilmentStatus} /> },
                { label: t("total"), value: formatPkr(order.totalAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("quantitySummary")}>
            <DetailGrid
              items={[
                { label: t("orderedKg"), value: `${formatKg(order.totalKg)} ${t("kg")}` },
                { label: t("invoicedKg"), value: `${formatKg(invoicedKg)} ${t("kg")}` },
                { label: t("remainingKg"), value: `${formatKg(remainingKg)} ${t("kg")}` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("products")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("product")}</th>
                  <th className="text-right">{t("orderedKg")}</th>
                  <th className="text-right">{t("invoicedKg")}</th>
                  <th className="text-right">{t("remainingKg")}</th>
                  <th className="text-right">{t("rate")}</th>
                  <th className="text-right">{t("amount")}</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.id ?? `${line.productId}-${line.qtyKg}`}>
                    <td>
                      <span className="block text-xs text-brand-muted">
                        {salesProductTypeLabel(line.productTypeLabel, line.lineType)}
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
          <DetailPanel title={t("invoiceHistory")}>
            {invoices.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noInvoicesFromOrder")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("invoice")}</th>
                    <th>{t("date")}</th>
                    <th className="text-right">{t("totalKg")}</th>
                    <th className="text-right">{t("amount")}</th>
                    <th>{t("paymentStatus")}</th>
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
                      <td>{formatDisplayDate(invoice.date)}</td>
                      <td className="text-right tabular-nums">{formatKg(invoice.qtyKg)} {t("kg")}</td>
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
        title={t("cancelOrderQuestion")}
        description={t("cancelOrderHelp")}
        confirmLabel={t("cancelOrder")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/orders/${order.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.order === "string" ? uiErrorMessage(errors.order, t("couldNotCancel")) : t("couldNotCancel") }),
          });
        }}
      />
    </>
  );
}
