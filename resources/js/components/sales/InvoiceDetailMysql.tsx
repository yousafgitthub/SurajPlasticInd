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
import { formatKg, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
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
        description="Finished stock sold and customer khata for this invoice."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Invoices", href: "/sales/invoices" },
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
              title="Print receipt"
              aria-label={`Print receipt for ${invoice.number}`}
              onClick={() => setPrintOpen(true)}
            >
              <Printer className="h-4 w-4" aria-hidden />
              Print receipt
            </OutlineButton>
            {invoice.status === "draft" ? <PrimaryButton href={`/sales/invoices/${invoice.id}/edit`}>Edit draft</PrimaryButton> : null}
            {invoice.status === "draft" ? (
              <PrimaryButton type="button" processing={busy} onClick={() => setConfirmPost(true)}>
                Post
              </PrimaryButton>
            ) : null}
            {invoice.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel invoice
              </OutlineButton>
            ) : null}
            {invoice.status === "posted" && invoice.outstandingAmount > 0 ? (
              <PrimaryButton href={`/sales/payments/new?person=${invoice.personId}&invoice=${invoice.id}&direction=in`}>
                Receive payment
              </PrimaryButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Invoice number", value: invoice.number },
                { label: "Date", value: invoice.date },
                { label: "Customer", value: invoice.personName ?? "—" },
                {
                  label: "Original order",
                  value: invoice.orderId && invoice.orderNumber ? (
                    <Link href={`/sales/orders/${invoice.orderId}`} className="font-semibold text-brand-emerald hover:underline">
                      {invoice.orderNumber}
                    </Link>
                  ) : (
                    "Direct sale"
                  ),
                },
                {
                  label: "Payment status",
                  value: <StatusBadge status={invoice.paymentStatus} label={invoice.paymentLabel ?? invoice.paymentStatus} />,
                },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Totals">
            <DetailGrid
              items={[
                { label: "Quantity", value: `${formatKg(invoice.totalKg)} KG` },
                { label: "Subtotal", value: formatPkr(invoice.subtotal) },
                { label: "Discount", value: formatPkr(invoice.discount) },
                { label: "Grand total", value: formatPkr(invoice.totalAmount) },
                { label: "Paid amount", value: formatPkr(invoice.receivedAmount) },
                { label: "Remaining balance", value: formatPkr(invoice.outstandingAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Lines">
            <Table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Product</th>
                  <th className="text-right">KG</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id ?? `${line.lineType}-${line.productId}-${line.danaCategoryId}-${line.qtyKg}`}>
                    <td>{line.productTypeLabel ?? (line.lineType === "dana" ? "Dana" : "Finished Bags")}</td>
                    <td>
                      {line.productName}
                      {line.lineType === "dana" && line.color ? (
                        <span className="block text-xs text-brand-muted">{line.color}</span>
                      ) : null}
                    </td>
                    <td className="text-right tabular-nums">
                      {formatKg(line.qtyKg)} KG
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
          <DetailPanel title="Stock movements">
            {movements.length === 0 ? (
              <p className="text-sm text-brand-muted">No stock movements until the invoice is posted.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">KG</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((move) => (
                    <tr key={move.id}>
                      <td>{move.type}</td>
                      <td>{move.note}</td>
                      <td className="text-right tabular-nums">{formatKg(move.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title="Khata">
            {khata.length === 0 ? (
              <p className="text-sm text-brand-muted">No khata rows until the invoice is posted.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td>{entry.entry_type}</td>
                      <td>{entry.note}</td>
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
        title="Post this invoice?"
        description={`This will sell ${formatKg(invoice.totalKg)} KG, deduct finished stock, and record ${formatPkr(invoice.totalAmount)} on the customer khata.`}
        confirmLabel="Post invoice"
        tone="primary"
        busy={busy}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          router.post(`/sales/invoices/${invoice.id}/post`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? errors.invoice : "Post failed." }),
          });
        }}
      />
      <InvoiceReceiptPrintDialog open={printOpen} receipt={receipt} onClose={() => setPrintOpen(false)} />
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this invoice?"
        description="Posted stock and invoice khata will be reversed. Related payment documents must be cancelled first."
        confirmLabel="Cancel invoice"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/invoices/${invoice.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? errors.invoice : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
