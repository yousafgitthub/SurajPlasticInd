"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  Field,
  FilterBar,
  FilterSelect,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  StatusBadge,
  SummaryCard,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import type { OperatorPayMethod, PayrollDocument, PayrollLine, PayrollPeriodType } from "@/payroll/types";
import { blankPayrollLine, payrollTotals } from "@/payroll/utils";
import { formatRs } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

export function PayrollPage() {
  const toast = useToast();
  const { state, personById, savePayroll, ready, persistenceNote } = useFactoryStore();
  const [personId, setPersonId] = useState("");
  const [periodType, setPeriodType] = useState<PayrollPeriodType>("weekly");
  const [periodStart, setPeriodStart] = useState(todayIsoDate());
  const [periodEnd, setPeriodEnd] = useState(todayIsoDate());
  const [advanceAmount, setAdvanceAmount] = useState("0");
  const [deductionAmount, setDeductionAmount] = useState("0");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<OperatorPayMethod>("cash");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<PayrollLine[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  const workers = state.people.filter((person) => person.roles.includes("worker"));
  const openTheka = state.thekaEntries.filter(
    (entry) => entry.personId === personId && entry.approvalStatus === "approved" && !entry.payrollId,
  );

  const totals = useMemo(
    () => payrollTotals(lines, Number(advanceAmount) || 0, Number(deductionAmount) || 0, Number(paidAmount) || 0),
    [lines, advanceAmount, deductionAmount, paidAmount],
  );

  const rows = useMemo(() => {
    return state.payrollDocuments.filter((doc) => statusFilter === "all" || doc.status === statusFilter);
  }, [state.payrollDocuments, statusFilter]);

  const columns: Column<PayrollDocument>[] = [
    {
      id: "number",
      header: "Payroll",
      cell: (row) => (
        <Link href={`/people/payroll/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "worker", header: "Worker", cell: (row) => personById(row.personId)?.name ?? "—" },
    { id: "period", header: "Period", cell: (row) => `${row.periodType}: ${row.periodStart} → ${row.periodEnd}` },
    { id: "gross", header: "Gross", align: "right", cell: (row) => formatRs(row.grossEarning) },
    { id: "adv", header: "Advance", align: "right", cell: (row) => formatRs(row.advanceAmount) },
    { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paidAmount) },
    { id: "out", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  const loadThekaLines = () => {
    setLines(
      openTheka.map((entry) => ({
        id: `pline_${entry.id}`,
        thekaEntryId: entry.id,
        description: `${entry.number} · ${entry.productionKg} KG × ${entry.ratePerKg}`,
        amount: entry.earningAmount,
      })),
    );
  };

  const persist = (status: "draft" | "posted") => {
    const result = savePayroll({
      personId,
      periodType,
      periodStart,
      periodEnd,
      lines,
      advanceAmount: Number(advanceAmount) || 0,
      deductionAmount: Number(deductionAmount) || 0,
      paidAmount: Number(paidAmount) || 0,
      paymentMethod,
      notes,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save payroll", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Payroll posted" : "Draft saved",
      description: `${result.payroll.number}. ${persistenceNote}`,
    });
    setLines([]);
    setPaidAmount("");
    setAdvanceAmount("0");
  };

  return (
    <ListingPage
      title="Payroll"
      description="Weekly/monthly runs pull approved Theka earnings once. Advances and partial payments reduce net payable; outstanding stays visible."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "People & Finance" },
        { label: "Payroll" },
      ]}
      actions={<OutlineButton href="/people/operators/theka">Open Theka</OutlineButton>}
      summaries={
        <>
          <SummaryCard label="Runs" value={String(state.payrollDocuments.length)} hint={persistenceNote} />
          <SummaryCard
            label="Posted paid"
            value={formatRs(
              state.payrollDocuments.filter((d) => d.status === "posted").reduce((s, d) => s + d.paidAmount, 0),
            )}
            tone="emerald"
          />
          <SummaryCard
            label="Outstanding salaries"
            value={formatRs(
              state.payrollDocuments.filter((d) => d.status === "posted").reduce((s, d) => s + d.outstandingAmount, 0),
            )}
            tone="danger"
          />
        </>
      }
      filters={
        <FilterBar>
          <FilterSelect label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
        </FilterBar>
      }
    >
      <FormSection title="New payroll run">
        {errors.length ? (
          <div className="sm:col-span-2 rounded-card border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#991b1b]">
            <ul className="list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        ) : null}
        <Field label="Worker" htmlFor="pr-person" required>
          <Select
            id="pr-person"
            value={personId}
            onChange={(e) => {
              setPersonId(e.target.value);
              setLines([]);
            }}
          >
            <option value="">Select worker</option>
            {workers.map((person) => (
              <option key={person.id} value={person.id}>{person.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Period type" htmlFor="pr-type">
          <Select id="pr-type" value={periodType} onChange={(e) => setPeriodType(e.target.value as PayrollPeriodType)}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <FormField id="pr-start" label="Period start" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
        <FormField id="pr-end" label="Period end" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
        <FormField id="pr-adv" label="Advance" type="number" min="0" step="0.01" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} />
        <FormField id="pr-ded" label="Other deductions" type="number" min="0" step="0.01" value={deductionAmount} onChange={(e) => setDeductionAmount(e.target.value)} />
        <FormField id="pr-paid" label="Paid amount" type="number" min="0" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} hint="Partial payments allowed." />
        <Field label="Payment method" htmlFor="pr-method">
          <Select id="pr-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as OperatorPayMethod)}>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="jazzcash">JazzCash</option>
            <option value="easypaisa">Easypaisa</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <div className="sm:col-span-2 flex flex-wrap gap-2">
          <OutlineButton type="button" size="sm" onClick={loadThekaLines} disabled={!openTheka.length}>
            Load approved Theka ({openTheka.length})
          </OutlineButton>
          <OutlineButton
            type="button"
            size="sm"
            onClick={() => setLines((current) => [...current, blankPayrollLine("Manual / salary line", 0)])}
          >
            <Plus className="h-4 w-4" /> Manual line
          </OutlineButton>
        </div>
        <div className="sm:col-span-2 space-y-2">
          {lines.map((line) => (
            <div key={line.id} className="grid gap-2 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
              <div className="md:col-span-7">
                <FormField
                  id={`ld-${line.id}`}
                  label="Description"
                  value={line.description}
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((row) => (row.id === line.id ? { ...row, description: e.target.value } : row)),
                    )
                  }
                />
              </div>
              <div className="md:col-span-3">
                <FormField
                  id={`la-${line.id}`}
                  label="Amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.amount || ""}
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((row) =>
                        row.id === line.id ? { ...row, amount: Number(e.target.value) || 0 } : row,
                      ),
                    )
                  }
                />
              </div>
              <div className="flex items-end md:col-span-2">
                <OutlineButton type="button" className="w-full" onClick={() => setLines((c) => c.filter((row) => row.id !== line.id))}>
                  <Trash2 className="h-4 w-4" />
                </OutlineButton>
              </div>
            </div>
          ))}
        </div>
        <FormField id="pr-gross" label="Gross" readOnly value={formatRs(totals.grossEarning)} />
        <FormField id="pr-net" label="Net payable" readOnly value={formatRs(totals.netPayable)} />
        <FormField id="pr-out" label="Outstanding" readOnly value={formatRs(totals.outstandingAmount)} />
        <div className="sm:col-span-2">
          <Field label="Notes" htmlFor="pr-notes">
            <Textarea id="pr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2">
          <SecondaryButton type="button" onClick={() => persist("draft")}>Save draft</SecondaryButton>
          <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>Post payroll</PrimaryButton>
        </div>
      </FormSection>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={!ready}
          emptyTitle="No payroll runs"
          emptyDescription="Load approved Theka lines or add a monthly salary line."
        />
      </div>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this payroll?"
        description={`Pays ${formatRs(totals.paidAmount)} with ${formatRs(totals.outstandingAmount)} outstanding. Posts one Khata payment row — Theka payables are not recalculated.`}
        confirmLabel="Post payroll"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          persist("posted");
        }}
      />
    </ListingPage>
  );
}
