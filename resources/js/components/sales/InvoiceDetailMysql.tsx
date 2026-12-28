import { useMemo, useState } from "react";
import { Link, router } from "@inertiajs/react";
import { Printer } from "lucide-react";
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
import { khataEntryTypeLabel, salesProductTypeLabel, stockMoveTypeLabel, translateKhataDescription, translateStockNote, uiErrorMessage } from "@/lib/systemMessages";
import type { InvoiceDetail } from "./salesMysqlTypes";
import { InvoiceReceiptPrintDialog } from "./InvoiceReceiptPrintDialog";
import { receiptFromInvoiceDetail } from "./salesThermalReceiptPrint";

export function InvoiceDetailMysql({
  invoice,
  movements,
  khata,
}: {
  invoice: InvoiceDetail;
  movements: { id: number; type: string; qtyKg: number; note: string }[];
  khata: { entry_type: string; amount: number; note: string }[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmPost, setConfirmPost] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const receipt = useMemo(() => receiptFromInvoiceDetail(invoice), [invoice]);

  return (
    <>
      <DetailPage
        title={invoice.number}
        description={t("invoiceDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("invoices"), href: "/sales/invoices" },
          { label: invoice.number },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={invoice.status as "draft" | "posted" | "cancelled"} />
            <StatusBadge status={invoice.paymentStatus} label={invoice.paymentLabel ?? invoice.paymentStatus} />
          </div>
        }
        actions={
          <>
            <OutlineButton
              type="button"
              title={t("printReceipt")}
              aria-label={`${t("printReceipt")} ${invoice.number}`}
              onClick={() => setPrintOpen(true)}
            >
              <Printer className="h-4 w-4" aria-hidden />
              {t("printReceipt")}
            </OutlineButton>
            {invoice.status === "draft" ? <PrimaryButton href={`/sales/invoices/${invoice.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {invoice.status === "draft" ? (
              <PrimaryButton type="button" processing={busy} onClick={() => setConfirmPost(true)}>
                {t("confirmInvoice")}
              </PrimaryButton>
            ) : null}
            {invoice.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelInvoice")}
              </OutlineButton>
            ) : null}
            {invoice.status === "posted" && invoice.outstandingAmount > 0 ? (
              <PrimaryButton href={`/sales/payments/new?person=${invoice.personId}&invoice=${invoice.id}&direction=in`}>
                {t("receivePayment")}
              </PrimaryButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("basicDetails")}>
            <DetailGrid
              items={[
                { label: t("invoice"), value: invoice.number },
                { label: t("date"), value: formatDisplayDate(invoice.date) },
                { label: t("customer"), value: invoice.personName ?? "—" },
                {
                  label: t("originalOrder"),
                  value: invoice.orderId && invoice.orderNumber ? (
                    <Link href={`/sales/orders/${invoice.orderId}`} className="font-semibold text-brand-emerald hover:underline">
                      {invoice.orderNumber}
                    </Link>
                  ) : (
                    t("directSale")
                  ),
                },
                {
                  label: t("paymentStatus"),
                  value: <StatusBadge status={invoice.paymentStatus} label={invoice.paymentLabel ?? invoice.paymentStatus} />,
                },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("totals")}>
            <DetailGrid
              items={[
                { label: t("totalKg"), value: `${formatKg(invoice.totalKg)} ${t("kg")}` },
                { label: t("subtotal"), value: formatPkr(invoice.subtotal) },
                { label: t("discount"), value: formatPkr(invoice.discount) },
                { label: t("total"), value: formatPkr(invoice.totalAmount) },
                { label: t("paidAmount"), value: formatPkr(invoice.receivedAmount) },
                { label: t("stillToReceive"), value: formatPkr(invoice.outstandingAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("items")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("type")}</th>
                  <th>{t("product")}</th>
                  <th className="text-right">{t("kg")}</th>
                  <th className="text-right">{t("rate")}</th>
                  <th className="text-right">{t("amount")}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id ?? `${line.lineType}-${line.productId}-${line.danaCategoryId}-${line.qtyKg}`}>
                    <td>{salesProductTypeLabel(line.productTypeLabel, line.lineType)}</td>
                    <td>
                      {line.productName}
                      {line.lineType === "dana" && line.color ? (
                        <span className="block text-xs text-brand-muted">{line.color}</span>
                      ) : null}
                    </td>
                    <td className="text-right tabular-nums">
                      {formatKg(line.qtyKg)} {t("kg")}
                      {(() => {
                        const bags = approxBagsFromKg(line.qtyKg, line.kgPerBag);
                        return bags ? (
                          <span className="block text-xs text-brand-muted">{bags.text}</span>
                        ) : null;
                      })()}
                    </td>
                    <td className="text-right tabular-nums">{formatPkr(line.ratePerKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.amount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title={t("stockMovements")}>
            {movements.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noMovementsUntilPosted")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th>{t("note")}</th>
                    <th className="text-right">{t("kg")}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((move) => (
                    <tr key={move.id}>
                      <td>{stockMoveTypeLabel(move.type)}</td>
                      <td>{translateStockNote(move.note)}</td>
                      <td className="text-right tabular-nums">{formatKg(move.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title={t("khata")}>
            {khata.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noKhataUntilPosted")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th>{t("note")}</th>
                    <th className="text-right">{t("amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td>{khataEntryTypeLabel(entry.entry_type)}</td>
                      <td>{translateKhataDescription(entry.note)}</td>
                      <td className="text-right tabular-nums">{formatPkr(Number(entry.amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmPost}
        title={t("confirmInvoiceQuestion")}
        description={t("invoiceFormHelp")}
        confirmLabel={t("confirmInvoice")}
        tone="primary"
        busy={busy}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          router.post(`/sales/invoices/${invoice.id}/post`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? uiErrorMessage(errors.invoice, t("couldNotSaveInvoice")) : t("couldNotSaveInvoice") }),
          });
        }}
      />
      <InvoiceReceiptPrintDialog open={printOpen} receipt={receipt} onClose={() => setPrintOpen(false)} />
      <ConfirmationDialog
        open={confirmCancel}
        title={t("cancelInvoiceQuestion")}
        description={t("cancelInvoiceHelp")}
        confirmLabel={t("cancelInvoice")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/invoices/${invoice.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? uiErrorMessage(errors.invoice, t("couldNotCancel")) : t("couldNotCancel") }),
          });
        }}
      />
    </>
  );
}
