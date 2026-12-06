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
import { formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { PaymentDetail } from "./salesMysqlTypes";

export function PaymentDetailMysql({
  payment,
  khata,
}: {
  payment: PaymentDetail;
  khata: { entry_type: string; amount: number; note: string }[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
      <DetailPage
        title={payment.number}
        description="One khata row per posted payment document, plus allocations to invoices or supplier bills."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payments", href: "/sales/payments" },
          { label: payment.number },
        ]}
        meta={<StatusBadge status={payment.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {payment.status === "draft" ? <PrimaryButton href={`/sales/payments/${payment.id}/edit`}>Edit draft</PrimaryButton> : null}
            {payment.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/sales/payments/${payment.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.payment === "string" ? errors.payment : "Post failed." }),
                  })
                }
              >
                Post
              </PrimaryButton>
            ) : null}
            {payment.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: payment.date },
                { label: "Person", value: payment.personName ?? "—" },
                { label: "Direction", value: payment.direction === "in" ? "Receipt in" : "Payment out" },
                { label: "Method", value: payment.method },
                { label: "Reference", value: payment.reference || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Amounts">
            <DetailGrid
              items={[
                { label: "Amount", value: formatPkr(payment.amount) },
                { label: "Unallocated", value: formatPkr(payment.unallocatedAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Allocations">
            {payment.allocations.length === 0 ? (
              <p className="text-sm text-brand-muted">No allocations on this document.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Document</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.allocations.map((line) => (
                    <tr key={line.id}>
                      <td>{line.targetType}</td>
                      <td>{line.targetId}</td>
                      <td className="text-right tabular-nums">{formatPkr(line.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title="Khata">
            {khata.length === 0 ? (
              <p className="text-sm text-brand-muted">No khata row until the payment is posted.</p>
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
        title="Cancel this payment?"
        description="Posted khata will be removed and document outstanding amounts will be restored."
        confirmLabel="Cancel payment"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/payments/${payment.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.payment === "string" ? errors.payment : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
