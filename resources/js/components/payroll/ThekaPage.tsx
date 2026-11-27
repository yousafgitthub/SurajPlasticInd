"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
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
import type { ThekaEntry } from "@/payroll/types";
import { thekaEarning } from "@/payroll/utils";
import { formatKg, formatRs } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

export function ThekaPage() {
  const toast = useToast();
  const { state, personById, saveTheka, cancelTheka, ready, persistenceNote } = useFactoryStore();
  const [operatorId, setOperatorId] = useState(state.machineOperators.find((op) => op.active)?.id ?? "");
  const [date, setDate] = useState(todayIsoDate());
  const [productionKg, setProductionKg] = useState("1000");
  const [notes, setNotes] = useState("");
  const [danaBatchId, setDanaBatchId] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  const operator = state.machineOperators.find((op) => op.id === operatorId);
  const rate = operator?.perKgRate ?? 0;
  const earning = thekaEarning(Number(productionKg) || 0, rate);

  const rows = useMemo(() => {
    return state.thekaEntries.filter((entry) => statusFilter === "all" || entry.approvalStatus === statusFilter);
  }, [state.thekaEntries, statusFilter]);

  const columns: Column<ThekaEntry>[] = [
    { id: "number", header: "Ref", cell: (row) => <span className="font-semibold">{row.number}</span> },
    { id: "date", header: "Date", cell: (row) => row.date },
    {
      id: "operator",
      header: "Operator",
      cell: (row) => personById(row.personId)?.name ?? "—",
    },
    {
      id: "machine",
      header: "Machine",
      cell: (row) => state.machines.find((m) => m.id === row.machineId)?.name ?? "—",
    },
    { id: "kg", header: "Approved KG", align: "right", cell: (row) => formatKg(row.productionKg) },
    { id: "rate", header: "Rate", align: "right", cell: (row) => formatRs(row.ratePerKg) },
    { id: "earn", header: "Earning", align: "right", cell: (row) => formatRs(row.earningAmount) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.approvalStatus} /> },
    {
      id: "actions",
      header: "",
      cell: (row) =>
        row.approvalStatus === "approved" || row.approvalStatus === "draft" ? (
          <OutlineButton
            type="button"
            size="sm"
            onClick={() => {
              const result = cancelTheka(row.id);
              if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
              else toast.push({ tone: "success", title: "Theka cancelled" });
            }}
          >
            Cancel
          </OutlineButton>
        ) : null,
    },
  ];

  const persist = (approvalStatus: "draft" | "approved") => {
    const result = saveTheka({
      date,
      operatorId,
      productionKg: Number(productionKg) || 0,
      danaBatchId: danaBatchId || undefined,
      notes,
      approvalStatus,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save Theka", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: approvalStatus === "approved" ? "Theka approved" : "Theka draft saved",
      description: `${result.entry.number}: ${formatKg(result.entry.productionKg)} KG × ${formatRs(result.entry.ratePerKg)} = ${formatRs(result.entry.earningAmount)}. ${persistenceNote}`,
    });
    setProductionKg("");
    setNotes("");
    setDanaBatchId("");
  };

  const fillExample = (kg: number) => {
    setProductionKg(String(kg));
  };

  return (
    <ListingPage
      title="Dana Machine Theka"
      description="Per-KG earnings use explicitly approved production KG and the operator's configured rate (historical rate preserved on approval). Example: 1,000 KG × Rs 5 = Rs 5,000."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Machine Operators", href: "/people/operators" },
        { label: "Theka" },
      ]}
      actions={<OutlineButton href="/people/operators">Back to operators</OutlineButton>}
      summaries={
        <>
          <SummaryCard label="Entries" value={String(state.thekaEntries.length)} hint={persistenceNote} />
          <SummaryCard
            label="Approved earnings"
            value={formatRs(
              state.thekaEntries
                .filter((e) => e.approvalStatus === "approved" || e.approvalStatus === "paid")
                .reduce((s, e) => s + e.earningAmount, 0),
            )}
            tone="emerald"
          />
        </>
      }
      filters={
        <FilterBar>
          <FilterSelect label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
        </FilterBar>
      }
    >
      <FormSection
        title="New Theka entry"
        description="Payable KG is entered as approved production — not auto-taken from input or good-output totals."
        actions={
          <>
            <OutlineButton type="button" size="sm" onClick={() => fillExample(1000)}>1,000 KG example</OutlineButton>
            <OutlineButton type="button" size="sm" onClick={() => fillExample(800)}>800 KG example</OutlineButton>
          </>
        }
      >
        {errors.length ? (
          <div className="sm:col-span-2 rounded-card border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#991b1b]">
            <ul className="list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        ) : null}
        <FormField id="tk-date" label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label="Operator" htmlFor="tk-op" required>
          <Select id="tk-op" value={operatorId} onChange={(e) => setOperatorId(e.target.value)}>
            <option value="">Select</option>
            {state.machineOperators
              .filter((op) => op.active)
              .map((op) => (
                <option key={op.id} value={op.id}>
                  {personById(op.personId)?.name} · {formatRs(op.perKgRate)}/KG
                </option>
              ))}
          </Select>
        </Field>
        <FormField
          id="tk-kg"
          label="Approved production KG"
          type="number"
          min="0"
          step="0.001"
          required
          value={productionKg}
          onChange={(e) => setProductionKg(e.target.value)}
        />
        <FormField id="tk-rate" label="Rate / KG (from assignment)" readOnly value={formatRs(rate)} />
        <FormField id="tk-earn" label="Calculated earning" readOnly value={formatRs(earning)} />
        <Field label="Link Dana batch (optional)" htmlFor="tk-batch">
          <Select id="tk-batch" value={danaBatchId} onChange={(e) => setDanaBatchId(e.target.value)}>
            <option value="">None — manual approved KG</option>
            {state.danaBatches
              .filter((batch) => batch.status === "posted")
              .map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.number} · good {formatKg(batch.totalGoodOutputKg)} KG
                </option>
              ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notes" htmlFor="tk-notes">
            <Textarea id="tk-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2">
          <SecondaryButton type="button" onClick={() => persist("draft")}>Save draft</SecondaryButton>
          <PrimaryButton type="button" onClick={() => setConfirmApprove(true)}>Approve Theka</PrimaryButton>
        </div>
      </FormSection>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={!ready}
          emptyTitle="No Theka entries"
          emptyDescription="Approve daily operator KG to create a worker payable once."
        />
        <p className="mt-2 text-xs text-brand-muted">
          Approval posts one Khata payable. Include approved lines in{" "}
          <Link href="/people/payroll" className="text-brand-emerald hover:underline">Payroll</Link> to pay — earnings are not calculated twice.
        </p>
      </div>

      <ConfirmationDialog
        open={confirmApprove}
        title="Approve this Theka?"
        description={`${formatKg(Number(productionKg) || 0)} KG × ${formatRs(rate)} = ${formatRs(earning)}. Posts worker payable once.`}
        confirmLabel="Approve"
        tone="primary"
        onCancel={() => setConfirmApprove(false)}
        onConfirm={() => {
          setConfirmApprove(false);
          persist("approved");
        }}
      />
    </ListingPage>
  );
}
