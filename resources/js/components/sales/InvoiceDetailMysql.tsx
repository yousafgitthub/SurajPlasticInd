import { useMemo, useState } from "react";
import { router } from "@inertiajs/react";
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
import { formatKg, formatPkr } from "@/lib/format";
import type { InvoiceDetail } from "./salesMysqlTypes";
import { printInvoiceReceipt, receiptFromInvoiceDetail } from "./salesThermalReceiptPrint";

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
  const [confirmCancel, setConfirmCancel] = useState(false);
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
        meta={<StatusBadge status={invoice.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            <OutlineButton
              type="button"
              title="Print receipt"
              aria-label={`Print receipt for ${invoice.number}`}
              onClick={() => printInvoiceReceipt(receipt)}
            >
              <Printer className="h-4 w-4" aria-hidden />
              Print receipt
            </OutlineButton>
            {invoice.status === "draft" ? <PrimaryButton href={`/sales/invoices/${invoice.id}/edit`}>Edit draft</PrimaryButton> : null}
            {invoice.status === "draft" ? (
              <PrimaryButton
                type="button"
                onClick={() =>
                  router.post(`/sales/invoices/${invoice.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? errors.invoice : "Post failed." }),
                  })
                }
              >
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
                { label: "Date", value: invoice.date },
                { label: "Customer", value: invoice.personName ?? "—" },
                { label: "Order", value: invoice.orderNumber ?? "—" },
                { label: "Payment", value: invoice.paymentStatus },
                { label: "Notes", value: invoice.notes || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Totals">
            <DetailGrid
              items={[
                { label: "KG", value: `${formatKg(invoice.totalKg)} KG` },
                { label: "Total", value: formatPkr(invoice.totalAmount) },
                { label: "Received", value: formatPkr(invoice.receivedAmount) },
                { label: "Outstanding", value: formatPkr(invoice.outstandingAmount) },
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
        open={confirmCancel}
        title="Cancel this invoice?"
        description="Posted stock and invoice khata will be reversed. Related payment documents must be cancelled first."
        confirmLabel="Cancel invoice"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          router.post(`/sales/invoices/${invoice.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.invoice === "string" ? errors.invoice : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
