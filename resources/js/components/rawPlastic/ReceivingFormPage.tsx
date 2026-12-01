"use client";

import { useMemo, useState } from "react";
import { useAppRouter as useRouter } from "@/lib/inertia-navigation";
import { Plus, Trash2 } from "lucide-react";
import { PersonPicker } from "@/components/people/PersonPicker";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  Input,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { PlasticReceipt, ReceiptLine } from "@/rawPlastic/types";
import { lineAmount, outstandingOf, sumLines, todayIsoDate } from "@/rawPlastic/utils";
import { applyCategoryToLine, blankReceiptLine } from "./lineHelpers";

type ReceivingFormPageProps = {
  receiptId?: string;
};

export function ReceivingFormPage({ receiptId }: ReceivingFormPageProps) {
  const router = useRouter();
  const toast = useToast();
  const { state, saveReceipt, receiptById, persistenceNote } = useFactoryStore();
  const existing = receiptId ? receiptById(receiptId) : undefined;

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [personId, setPersonId] = useState(existing?.personId ?? "");
  const [vehicleRef, setVehicleRef] = useState(existing?.vehicleRef ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [paidAmount, setPaidAmount] = useState(String(existing?.paidAmount ?? 0));
  const [lines, setLines] = useState<ReceiptLine[]>(
    existing?.lines?.length ? existing.lines : [blankReceiptLine(state.categories, [])],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);

  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const totals = useMemo(() => sumLines(lines), [lines]);
  const paid = Number(paidAmount) || 0;
  const outstanding = outstandingOf(totals.totalAmount, paid);

  const updateLine = (id: string, patch: Partial<ReceiptLine>) => {
    setLines((current) =>
      current.map((line) => {
        if (line.id !== id) return line;
        const next = { ...line, ...patch };
        if (patch.categoryId) {
          return applyCategoryToLine(next, state.categories.find((entry) => entry.id === patch.categoryId), []);
        }
        next.amount = lineAmount(next.qtyKg, next.ratePerKg);
        return next;
      }),
    );
  };

  const persist = (status: "draft" | "posted") => {
    const result = saveReceipt({
      id: existing?.id,
      date,
      personId,
      vehicleRef,
      notes,
      lines,
      paidAmount: paid,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save receipt", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Receipt posted" : "Draft saved",
      description: `${result.receipt.number}. ${persistenceNote}`,
    });
    router.push(`/raw-material/receiving/${result.receipt.id}`);
  };

  if (receiptId && !existing) {
    return (
      <FormPage title="Receipt not found" breadcrumbs={[{ label: "Home", href: "/" }, { label: "Plastic Receiving", href: "/raw-material/receiving" }, { label: "Missing" }]}>
        <p className="text-sm text-brand-muted">That receipt id is not in the local workspace.</p>
        <OutlineButton href="/raw-material/receiving">Back to list</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New plastic receipt"}
        description="Receiving creates stock. Sorting is a later, separate transaction."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Plastic Receiving", href: "/raw-material/receiving" },
          { label: existing ? existing.number : "New" },
        ]}
        errorSummary={
          errors.length ? (
            <ul className="list-disc space-y-1 pl-5">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null
        }
        footer={
          locked ? (
            <OutlineButton href={`/raw-material/receiving/${existing?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/raw-material/receiving">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>
                Post receipt
              </PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        {locked ? (
          <p className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
            This receipt is {existing?.status}. Open detail to cancel if needed, then create a correction receipt.
          </p>
        ) : null}

        <FormSection title="Receipt header">
          <FormField id="receipt-date" label="Receipt date" type="date" required value={date} disabled={locked} onChange={(event) => setDate(event.target.value)} />
          <div className="sm:col-span-1">
            <PersonPicker value={personId} onChange={setPersonId} error={errors.find((entry) => entry.toLowerCase().includes("supplier") || entry.toLowerCase().includes("person"))} />
          </div>
          <FormField
            id="vehicle-ref"
            label="Vehicle / reference"
            value={vehicleRef}
            disabled={locked}
            onChange={(event) => setVehicleRef(event.target.value)}
            placeholder="Optional"
          />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="receipt-notes">
              <Textarea id="receipt-notes" value={notes} disabled={locked} onChange={(event) => setNotes(event.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Material lines"
          description="Use Mixed / Unsorted for mixed loads. Pre-sorted Colorful, White, or Milky can be received already separated."
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setLines((current) => [...current, blankReceiptLine(state.categories, [])])}>
                <Plus className="h-4 w-4" aria-hidden />
                Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Field label={`Material ${index + 1}`} htmlFor={`cat-${line.id}`} required>
                    <Select
                      id={`cat-${line.id}`}
                      value={line.categoryId}
                      disabled={locked}
                      onChange={(event) => updateLine(line.id, { categoryId: event.target.value })}
                    >
                      {state.categories.filter((entry) => entry.active).map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`color-${line.id}`}
                    label="Color"
                    required
                    value={line.color}
                    disabled={locked}
                    onChange={(event) => updateLine(line.id, { color: event.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`qty-${line.id}`}
                    label="Qty KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    value={line.qtyKg || ""}
                    disabled={locked}
                    onChange={(event) => updateLine(line.id, { qtyKg: Number(event.target.value) || 0 })}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`rate-${line.id}`}
                    label="Rate / KG"
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.ratePerKg || ""}
                    disabled={locked}
                    onChange={(event) => updateLine(line.id, { ratePerKg: Number(event.target.value) || 0 })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Field label="Amount" htmlFor={`amt-${line.id}`}>
                    <Input id={`amt-${line.id}`} value={formatRs(line.amount)} readOnly />
                  </Field>
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || lines.length === 1}
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() => setLines((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
                <p className="md:col-span-12 text-xs text-brand-muted">
                  Stock state on post: <strong>{line.sortedState}</strong>
                </p>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Totals & payment">
          <Field label="Total KG" htmlFor="total-kg">
            <Input id="total-kg" value={`${formatKg(totals.totalKg)} KG`} readOnly />
          </Field>
          <Field label="Total amount" htmlFor="total-amt">
            <Input id="total-amt" value={formatRs(totals.totalAmount)} readOnly />
          </Field>
          <FormField
            id="paid-amt"
            label="Paid amount"
            type="number"
            min="0"
            step="0.01"
            value={paidAmount}
            disabled={locked}
            onChange={(event) => setPaidAmount(event.target.value)}
          />
          <Field label="Remaining payable" htmlFor="out-amt">
            <Input id="out-amt" value={formatRs(outstanding)} readOnly />
          </Field>
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this receipt?"
        description="Posting updates stock lots and supplier Khata. Sorting is still a separate step."
        confirmLabel="Post receipt"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          persist("posted");
        }}
      />
    </>
  );
}
