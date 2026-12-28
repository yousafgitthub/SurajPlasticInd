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
import { formatDisplayDate, formatRs } from "@/lib/format"; 
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { t } from "@/lib/labels";
import { khataEntryTypeLabel, uiErrorMessage } from "@/lib/systemMessages";

function methodLabel(method: string) {
  if (method === "cash") return t("cash");
  if (method === "bank") return t("bank");
  return method;
}

type PayrollDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  personName?: string;
  amount: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentMethod: string;
  status: string;
};

export function PayrollDetailMysql({
  payroll,
  khata,
}: {
  payroll: PayrollDetail;
  khata: { entry_type: string; amount: number; note: string }[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
      <DetailPage
        title={payroll.number}
        description={t("payrollDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("payroll"), href: "/people/payroll" },
          { label: payroll.number },
        ]}
        meta={<StatusBadge status={payroll.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {payroll.status === "draft" ? <PrimaryButton href={`/people/payroll/${payroll.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {payroll.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/people/payroll/${payroll.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.payroll === "string" ? uiErrorMessage(errors.payroll, t("couldNotSavePayroll")) : t("couldNotSavePayroll") }),
                  })
                }
              >
                {t("confirmPayroll")}
              </PrimaryButton>
            ) : null}
            {payroll.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelPayroll")}
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("payroll")}>
            <DetailGrid
              items={[
                { label: t("date"), value: formatDisplayDate(payroll.date) },
                {
                  label: t("worker"),
                  value: payroll.personId ? (
                    <Link href={`/people/khata?person=${payroll.personId}`} className="text-brand-emerald hover:underline">
                      {payroll.personName ?? "—"}
                    </Link>
                  ) : (
                    "—"
                  ),
                },
                { label: t("amount"), value: formatRs(payroll.amount) },
                { label: t("paid"), value: formatRs(payroll.paidAmount) },
                { label: t("stillToPay"), value: formatRs(payroll.outstandingAmount) },
                { label: t("method"), value: methodLabel(payroll.paymentMethod) },
              ]}
            />
          </DetailPanel>
          {khata.length > 0 ? (
            <DetailPanel title={t("khataEntries")}>
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th className="text-right">{t("amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td>{khataEntryTypeLabel(entry.entry_type)}</td>
                      <td className="text-right">{formatRs(Number(entry.amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </DetailPanel>
          ) : (
            <p className="text-sm text-brand-muted">{t("noKhataUntilPosted")}</p>
          )}
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title={t("cancelPayrollQuestion")}
        description={t("cancelPayrollHelp")}
        confirmLabel={t("cancelPayroll")}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          router.post(`/people/payroll/${payroll.id}/cancel`);
        }}
      />
    </>
  );
}
