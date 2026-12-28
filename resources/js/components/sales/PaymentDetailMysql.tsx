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
import { formatDisplayDate, formatPkr } from "@/lib/format"; 
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { t } from "@/lib/labels";
import { khataEntryTypeLabel, paymentTargetTypeLabel, translateStockNote, uiErrorMessage } from "@/lib/systemMessages";
import type { PaymentDetail } from "./salesMysqlTypes";

function methodLabel(method: string) {
  if (method === "cash") return t("cash");
  if (method === "bank") return t("bank");
  return method;
}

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
        description={t("paymentDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("payments"), href: "/sales/payments" },
          { label: payment.number },
        ]}
        meta={<StatusBadge status={payment.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {payment.status === "draft" ? <PrimaryButton href={`/sales/payments/${payment.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {payment.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/sales/payments/${payment.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.payment === "string" ? uiErrorMessage(errors.payment, t("couldNotSavePayment")) : t("couldNotSavePayment") }),
                  })
                }
              >
                {t("confirmPayment")}
              </PrimaryButton>
            ) : null}
            {payment.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelPayment")}
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("basicDetails")}>
            <DetailGrid
              items={[
                { label: t("date"), value: formatDisplayDate(payment.date) },
                { label: t("person"), value: payment.personName ?? "—" },
                { label: t("direction"), value: payment.direction === "in" ? t("moneyReceived") : t("moneyPaid") },
                { label: t("method"), value: methodLabel(payment.method) },
                { label: t("reference"), value: payment.reference || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("amounts")}>
            <DetailGrid
              items={[
                { label: t("amount"), value: formatPkr(payment.amount) },
                { label: t("amountLeft"), value: formatPkr(payment.unallocatedAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("billsForThisPayment")}>
            {payment.allocations.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noAllocations")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th>{t("document")}</th>
                    <th className="text-right">{t("amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.allocations.map((line) => (
                    <tr key={line.id}>
                      <td>{paymentTargetTypeLabel(line.targetType)}</td>
                      <td>{line.targetId}</td>
                      <td className="text-right tabular-nums">{formatPkr(line.amount)}</td>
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
                      <td>{translateStockNote(entry.note)}</td>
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
        title={t("cancelPaymentQuestion")}
        description={t("cancelPaymentHelp")}
        confirmLabel={t("cancelPayment")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/sales/payments/${payment.id}/cancel`, {}, {
            onError: (errors) =>
              toast.push({ tone: "danger", title: typeof errors.payment === "string" ? uiErrorMessage(errors.payment, t("couldNotCancel")) : t("couldNotCancel") }),
          });
        }}
      />
    </>
  );
}
