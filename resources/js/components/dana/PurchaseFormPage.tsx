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
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { blankPurchaseLine, goodDanaCategories, sumPurchaseLines } from "@/dana/utils";
import type { DanaPurchaseLine } from "@/dana/types";
import { formatKg, formatRs } from "@/lib/format";
import { lineAmount, outstandingOf, todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

type PurchaseFormPageProps = {
  purchaseId?: string;
};

export function PurchaseFormPage({ purchaseId }: PurchaseFormPageProps) {
  const router = useRouter();
  const toast = useToast();
  const { state, saveDanaPurchase, danaPurchaseById, persistenceNote } = useFactoryStore();
  const existing = purchaseId ? danaPurchaseById(purchaseId) : undefined;

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [personId, setPersonId] = useState(existing?.personId ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [paidAmount, setPaidAmount] = useState(String(existing?.paidAmount ?? 0));
  const [lines, setLines] = useState<DanaPurchaseLine[]>(
    existing?.lines?.length ? existing.lines : [blankPurchaseLine(state.danaCategories)],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);

  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const totals = useMemo(() => sumPurchaseLines(lines), [lines]);
  const paid = Number(paidAmount) || 0;
  const outstanding = outstandingOf(totals.totalAmount, paid);

  const persist = (status: "draft" | "posted") => {
    const result = saveDanaPurchase({
      id: existing?.id,
      date,
      personId,
      notes,
      lines,
      paidAmount: paid,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save purchase", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Dana purchase posted" : "Draft saved",
      description: `${result.purchase.number}. Purchased stock marked separately from manufactured. ${persistenceNote}`,
    });
    router.push(`/dana/purchases/${result.purchase.id}`);
  };

  if (purchaseId && !existing) {
    return (
      <FormPage
        title="Purchase not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
          { label: "Missing" },
        ]}
      >
        <OutlineButton href="/dana/purchases">Back to list</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New Dana purchase"}
        description="External Dana is stored as purchased lots with the rate on each line."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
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
            <OutlineButton href={`/dana/purchases/${existing?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/dana/purchases">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>
                Post purchase
              </PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>

        <FormSection title="Purchase header">
          <FormField id="purchase-date" label="Purchase date" type="date" required value={date} disabled={locked} onChange={(event) => setDate(event.target.value)} />
          <div className="sm:col-span-1">
            <PersonPicker
              value={personId}
              onChange={setPersonId}
              roleFilter="dana_supplier"
              label="Dana supplier"
              error={errors.find((entry) => entry.toLowerCase().includes("supplier") || entry.toLowerCase().includes("person"))}
            />
          </div>
          <FormField
            id="paid"
            label="Paid amount"
            type="number"
            min="0"
            step="0.01"
            value={paidAmount}
            disabled={locked}
            onChange={(event) => setPaidAmount(event.target.value)}
          />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="purchase-notes">
              <Textarea id="purchase-notes" value={notes} disabled={locked} onChange={(event) => setNotes(event.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Dana lines"
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setLines((current) => [...current, blankPurchaseLine(state.danaCategories)])}>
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
                  <Field label={`Dana ${index + 1}`} htmlFor={`p-cat-${line.id}`} required>
                    <Select
                      id={`p-cat-${line.id}`}
                      value={line.categoryId}
                      disabled={locked}
                      onChange={(event) => {
                        const category = state.danaCategories.find((entry) => entry.id === event.target.value);
                        setLines((current) =>
                          current.map((entry) =>
                            entry.id === line.id
                              ? {
                                  ...entry,
                                  categoryId: event.target.value,
                                  color: category?.defaultColor ?? entry.color,
                                  amount: lineAmount(entry.qtyKg, entry.ratePerKg),
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      {goodDanaCategories(state.danaCategories).map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`p-color-${line.id}`}
                    label="Color"
                    required
                    disabled={locked}
                    value={line.color}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) => (entry.id === line.id ? { ...entry, color: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`p-qty-${line.id}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    disabled={locked}
                    value={line.qtyKg || ""}
                    onChange={(event) => {
                      const qtyKg = Number(event.target.value) || 0;
                      setLines((current) =>
                        current.map((entry) =>
                          entry.id === line.id
                            ? { ...entry, qtyKg, amount: lineAmount(qtyKg, entry.ratePerKg) }
                            : entry,
                        ),
                      );
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`p-rate-${line.id}`}
                    label="Rate / KG"
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.ratePerKg || ""}
                    onChange={(event) => {
                      const ratePerKg = Number(event.target.value) || 0;
                      setLines((current) =>
                        current.map((entry) =>
                          entry.id === line.id
                            ? { ...entry, ratePerKg, amount: lineAmount(entry.qtyKg, ratePerKg) }
                            : entry,
                        ),
                      );
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField id={`p-amt-${line.id}`} label="Amount" readOnly value={formatRs(line.amount)} />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || lines.length === 1}
                    onClick={() => setLines((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Totals">
          <FormField id="tot-kg" label="Total KG" readOnly value={formatKg(totals.totalKg)} />
          <FormField id="tot-amt" label="Total amount" readOnly value={formatRs(totals.totalAmount)} />
          <FormField id="tot-out" label="Outstanding" readOnly value={formatRs(outstanding)} />
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this Dana purchase?"
        description="Creates purchased Dana stock and Khata payable/payment entries once for this document."
        confirmLabel="Post purchase"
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
