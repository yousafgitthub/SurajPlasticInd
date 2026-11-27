"use client";

import { useMemo, useState } from "react";
import { useAppRouter as useRouter, useAppSearchParams as useSearchParams } from "@/lib/inertia-navigation";
import { Plus, Trash2 } from "lucide-react";
import { PersonPicker } from "@/components/people/PersonPicker";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import type { PaymentAllocation, PaymentDirection, PaymentMethod } from "@/sales/types";
import { formatRs } from "@/lib/format";
import { roundMoney, todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

function blankAllocation(targetType: PaymentAllocation["targetType"] = "sales_invoice"): PaymentAllocation {
  return {
    id: `alloc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    targetType,
    targetId: "",
    amount: 0,
  };
}

export function PaymentFormPage({ paymentId }: { paymentId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { state, savePaymentDocument, paymentById, persistenceNote, payableOf, receivableOf } = useFactoryStore();
  const existing = paymentId ? paymentById(paymentId) : undefined;

  const prePerson = params.get("person") ?? "";
  const preInvoice = params.get("invoice") ?? "";

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [personId, setPersonId] = useState(existing?.personId ?? prePerson);
  const [direction, setDirection] = useState<PaymentDirection>(existing?.direction ?? "in");
  const [amount, setAmount] = useState(String(existing?.amount ?? ""));
  const [method, setMethod] = useState<PaymentMethod>(existing?.method ?? "cash");
  const [reference, setReference] = useState(existing?.reference ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [allocations, setAllocations] = useState<PaymentAllocation[]>(
    existing?.allocations?.length
      ? existing.allocations
      : preInvoice
        ? [{ ...blankAllocation("sales_invoice"), targetId: preInvoice, amount: 0 }]
        : [],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);
  const locked = existing?.status === "posted" || existing?.status === "cancelled";

  const allocated = useMemo(
    () => roundMoney(allocations.reduce((sum, line) => sum + (Number(line.amount) || 0), 0)),
    [allocations],
  );
  const payAmount = Number(amount) || 0;
  const unallocated = roundMoney(Math.max(payAmount - allocated, 0));

  const openTargets = useMemo(() => {
    if (direction === "in") {
      return state.salesInvoices
        .filter((invoice) => invoice.status === "posted" && invoice.personId === personId && invoice.outstandingAmount > 0)
        .map((invoice) => ({
          id: invoice.id,
          label: `${invoice.number} · out ${formatRs(invoice.outstandingAmount)}`,
          type: "sales_invoice" as const,
          outstanding: invoice.outstandingAmount,
        }));
    }
    const receipts = state.receipts
      .filter((receipt) => receipt.status === "posted" && receipt.personId === personId && receipt.outstandingAmount > 0)
      .map((receipt) => ({
        id: receipt.id,
        label: `${receipt.number} (plastic) · out ${formatRs(receipt.outstandingAmount)}`,
        type: "plastic_receipt" as const,
        outstanding: receipt.outstandingAmount,
      }));
    const purchases = state.danaPurchases
      .filter((purchase) => purchase.status === "posted" && purchase.personId === personId && purchase.outstandingAmount > 0)
      .map((purchase) => ({
        id: purchase.id,
        label: `${purchase.number} (dana) · out ${formatRs(purchase.outstandingAmount)}`,
        type: "dana_purchase" as const,
        outstanding: purchase.outstandingAmount,
      }));
    return [...receipts, ...purchases];
  }, [direction, personId, state.salesInvoices, state.receipts, state.danaPurchases]);

  const persist = (status: "draft" | "posted") => {
    const result = savePaymentDocument({
      id: existing?.id,
      date,
      personId,
      direction,
      amount: payAmount,
      method,
      reference,
      notes,
      allocations: allocations.map((line) => ({ ...line, amount: Number(line.amount) || 0 })),
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save payment", description: result.errors[0] });
      return;
    }
    toast.push({
      tone: "success",
      title: status === "posted" ? "Payment posted" : "Draft saved",
      description: `${result.payment.number}. One Khata row only. ${persistenceNote}`,
    });
    router.push(`/sales/payments/${result.payment.id}`);
  };

  if (paymentId && !existing) {
    return (
      <FormPage title="Payment not found" breadcrumbs={[{ label: "Payments", href: "/sales/payments" }]}>
        <OutlineButton href="/sales/payments">Back</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New payment"}
        description="Creates a single ledger posting. Allocate to open documents without re-posting their original payable/receivable."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payments", href: "/sales/payments" },
          { label: existing ? existing.number : "New" },
        ]}
        errorSummary={
          errors.length ? (
            <ul className="list-disc space-y-1 pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          ) : null
        }
        footer={
          locked ? (
            <OutlineButton href={`/sales/payments/${existing?.id}`}>Back</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/payments">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>Save draft</SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>Post payment</PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <FormSection title="Payment header">
          <FormField id="pay-date" label="Date" type="date" required value={date} disabled={locked} onChange={(e) => setDate(e.target.value)} />
          {direction === "in" ? (
            <PersonPicker
              value={personId}
              onChange={(id) => {
                setPersonId(id);
                setAllocations([]);
              }}
              roleFilter="customer"
              label="Customer"
            />
          ) : (
            <Field label="Supplier / person" htmlFor="pay-person" required>
              <Select
                id="pay-person"
                value={personId}
                disabled={locked}
                onChange={(e) => {
                  setPersonId(e.target.value);
                  setAllocations([]);
                }}
              >
                <option value="">Select person</option>
                {state.people
                  .filter((person) => person.roles.includes("raw_supplier") || person.roles.includes("dana_supplier"))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                      {person.phone ? ` · ${person.phone}` : ""}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          <Field label="Direction" htmlFor="direction" required>
            <Select
              id="direction"
              value={direction}
              disabled={locked}
              onChange={(e) => {
                setDirection(e.target.value as PaymentDirection);
                setAllocations([]);
              }}
            >
              <option value="in">Receipt in (customer pays us)</option>
              <option value="out">Payment out (we pay supplier)</option>
            </Select>
          </Field>
          <FormField id="amount" label="Amount" type="number" min="0" step="0.01" required value={amount} disabled={locked} onChange={(e) => setAmount(e.target.value)} />
          <Field label="Method" htmlFor="method" required>
            <Select id="method" value={method} disabled={locked} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <FormField id="ref" label="Reference" value={reference} disabled={locked} onChange={(e) => setReference(e.target.value)} />
          {personId ? (
            <p className="sm:col-span-2 text-sm text-brand-muted">
              Payable {formatRs(payableOf(personId))} · Receivable {formatRs(receivableOf(personId))}
            </p>
          ) : null}
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="pay-notes">
              <Textarea id="pay-notes" value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Allocations"
          description="Optional. Unallocated amount is allowed and still posts once to Khata."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() =>
                  setAllocations((current) => [
                    ...current,
                    blankAllocation(direction === "in" ? "sales_invoice" : "plastic_receipt"),
                  ])
                }
              >
                <Plus className="h-4 w-4" /> Add allocation
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {allocations.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-7">
                  <Field label={`Document ${index + 1}`} htmlFor={`t-${line.id}`} required>
                    <Select
                      id={`t-${line.id}`}
                      value={line.targetId}
                      disabled={locked}
                      onChange={(e) => {
                        const target = openTargets.find((entry) => entry.id === e.target.value);
                        setAllocations((current) =>
                          current.map((row) =>
                            row.id === line.id
                              ? {
                                  ...row,
                                  targetId: e.target.value,
                                  targetType: target?.type ?? row.targetType,
                                  amount: row.amount || target?.outstanding || 0,
                                }
                              : row,
                          ),
                        );
                      }}
                    >
                      <option value="">Select open document</option>
                      {openTargets.map((target) => (
                        <option key={target.id} value={target.id}>{target.label}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`ta-${line.id}`}
                    label="Amount"
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.amount || ""}
                    onChange={(e) =>
                      setAllocations((current) =>
                        current.map((row) =>
                          row.id === line.id ? { ...row, amount: Number(e.target.value) || 0 } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-2">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked}
                    onClick={() => setAllocations((current) => current.filter((row) => row.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
            <p className="text-sm text-brand-muted">
              Allocated {formatRs(allocated)} · Unallocated {formatRs(unallocated)}
            </p>
          </div>
        </FormSection>
      </FormPage>
      <ConfirmationDialog
        open={confirmPost}
        title="Post this payment?"
        description="Posts one Khata entry and updates allocated document balances. Does not re-create invoice receivables."
        confirmLabel="Post payment"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => { setConfirmPost(false); persist("posted"); }}
      />
    </>
  );
}
