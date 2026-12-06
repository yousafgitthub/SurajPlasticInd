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
import { formatRs } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";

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
        description="Worker payment recorded on this person's khata."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payroll", href: "/people/payroll" },
          { label: payroll.number },
        ]}
        meta={<StatusBadge status={payroll.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {payroll.status === "draft" ? <PrimaryButton href={`/people/payroll/${payroll.id}/edit`}>Edit draft</PrimaryButton> : null}
            {payroll.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/people/payroll/${payroll.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({ tone: "danger", title: typeof errors.payroll === "string" ? errors.payroll : "Post failed." }),
                  })
                }
              >
                Post
              </PrimaryButton>
            ) : null}
            {payroll.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel payroll
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Payroll">
            <DetailGrid
              items={[
                { label: "Date", value: payroll.date },
                {
                  label: "Worker",
                  value: payroll.personId ? (
                    <Link href={`/people/khata?person=${payroll.personId}`} className="text-brand-emerald hover:underline">
                      {payroll.personName ?? "—"}
                    </Link>
                  ) : (
                    "—"
                  ),
                },
                { label: "Amount", value: formatRs(payroll.amount) },
                { label: "Paid", value: formatRs(payroll.paidAmount) },
                { label: "Remaining", value: formatRs(payroll.outstandingAmount) },
                { label: "Method", value: payroll.paymentMethod },
              ]}
            />
          </DetailPanel>
          {khata.length > 0 ? (
            <DetailPanel title="Khata entries">
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td className="capitalize">{entry.entry_type}</td>
                      <td className="text-right">{formatRs(Number(entry.amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </DetailPanel>
          ) : (
            <p className="text-sm text-brand-muted">Khata rows appear after this payroll is posted.</p>
          )}
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this payroll?"
        description="Posted khata rows for this payroll will be removed. The person record is kept."
        confirmLabel="Cancel payroll"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          router.post(`/people/payroll/${payroll.id}/cancel`);
        }}
      />
    </>
  );
}
