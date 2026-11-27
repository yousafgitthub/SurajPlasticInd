"use client";

import { useState } from "react";
import { Link } from "@inertiajs/react";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  ConfirmationDialog,
  DetailGrid,
  DetailPanel,
  OutlineButton,
  StatusBadge,
  Table,
  useToast,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function PayrollDetailPage({ payrollId }: { payrollId: string }) {
  const toast = useToast();
  const { payrollById, personById, state, cancelPayroll, persistenceNote } = useFactoryStore();
  const payroll = payrollById(payrollId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!payroll) {
    return (
      <DetailPage title="Payroll not found" breadcrumbs={[{ label: "Payroll", href: "/people/payroll" }]}>
        <OutlineButton href="/people/payroll">Back</OutlineButton>
      </DetailPage>
    );
  }

  const person = personById(payroll.personId);
  const khata = state.khata.filter((entry) => entry.referenceType === "payroll" && entry.referenceId === payroll.id);

  return (
    <>
      <DetailPage
        title={payroll.number}
        description="Payroll run linked to Theka lines and a single Khata payment when posted."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payroll", href: "/people/payroll" },
          { label: payroll.number },
        ]}
        meta={<StatusBadge status={payroll.status} />}
        actions={
          payroll.status !== "cancelled" ? (
            <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
              Cancel payroll
            </OutlineButton>
          ) : null
        }
      >
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Summary">
            <DetailGrid
              items={[
                {
                  label: "Worker",
                  value: person ? (
                    <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">
                      {person.name}
                    </Link>
                  ) : (
                    "—"
                  ),
                },
                { label: "Period", value: `${payroll.periodType}: ${payroll.periodStart} → ${payroll.periodEnd}` },
                { label: "Gross", value: formatRs(payroll.grossEarning) },
                { label: "Advance", value: formatRs(payroll.advanceAmount) },
                { label: "Deductions", value: formatRs(payroll.deductionAmount) },
                { label: "Net payable", value: formatRs(payroll.netPayable) },
                { label: "Paid", value: formatRs(payroll.paidAmount) },
                { label: "Outstanding", value: formatRs(payroll.outstandingAmount) },
                { label: "Method", value: payroll.paymentMethod },
                { label: "Notes", value: payroll.notes || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Lines">
            <Table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payroll.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.description}</td>
                    <td className="text-right">{formatRs(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title="Khata">
            {khata.length ? (
              <ul className="space-y-1 text-sm">
                {khata.map((entry) => (
                  <li key={entry.id}>
                    {entry.type}: {formatRs(entry.amount)} — {entry.note}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">No Khata payment row until posted with a paid amount.</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this payroll?"
        description="Reverses the Khata payment and frees linked Theka lines."
        confirmLabel="Cancel payroll"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelPayroll(payroll.id);
          if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
          else toast.push({ tone: "success", title: "Payroll cancelled" });
        }}
      />
    </>
  );
}
