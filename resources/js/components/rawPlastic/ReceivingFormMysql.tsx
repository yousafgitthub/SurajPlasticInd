import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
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
import { lineAmount, outstandingOf, sumLines, todayIsoDate } from "@/rawPlastic/utils";
import { applyCategoryToLine, blankReceiptLine } from "./lineHelpers";
import type { ServerCategory, ServerPerson, ServerReceiptDetail } from "./receivingServerTypes";
import type { MaterialCategory, ReceiptLine } from "@/rawPlastic/types";

type Props = {
  receipt: ServerReceiptDetail | null;
  people: ServerPerson[];
  categories: ServerCategory[];
};

function asCategories(categories: ServerCategory[]): MaterialCategory[] {
  return categories.map((c) => ({
    id: String(c.id),
    name: c.name,
    isUnsortedBucket: c.isUnsortedBucket,
    active: true,
  }));
}

export function ReceivingFormMysql({ receipt, people, categories }: Props) {
  const toast = useToast();
  const cats = asCategories(categories);
  const isEdit = Boolean(receipt?.id);

  const initialLines: ReceiptLine[] = receipt?.lines.length
    ? receipt.lines.map((line) => ({
        id: String(line.id),
        categoryId: String(line.categoryId),
        color: line.color,
        qtyKg: line.qtyKg,
        ratePerKg: line.ratePerKg,
        amount: line.amount,
        sortedState: line.sortedState as "sorted" | "unsorted",
      }))
    : [blankReceiptLine(cats)];

  const form = useForm({
    receipt_date: receipt?.date ?? todayIsoDate(),
    person_id: receipt?.personId ?? "",
    vehicle_ref: receipt?.vehicleRef ?? "",
    notes: receipt?.notes ?? "",
    paid_amount: receipt?.paidAmount ?? 0,
    lines: initialLines.map((line) => ({
      category_id: Number(line.categoryId),
      color: line.color,
      qty_kg: line.qtyKg,
      rate_per_kg: line.ratePerKg,
    })),
    post: false,
  });

  const [linesUi, setLinesUi] = useState(initialLines);
  const [confirmPost, setConfirmPost] = useState(false);
  const [personModal, setPersonModal] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", phone: "" });

  const totals = useMemo(() => sumLines(linesUi), [linesUi]);
  const paid = Number(form.data.paid_amount) || 0;
  const outstanding = outstandingOf(totals.totalAmount, paid);
  const locked = receipt?.status === "posted" || receipt?.status === "cancelled";
  const formError = (form.errors as Record<string, string | undefined>).form;

  const syncLines = (next: ReceiptLine[]) => {
    setLinesUi(next);
    form.setData(
      "lines",
      next.map((line) => ({
        category_id: Number(line.categoryId),
        color: line.color,
        qty_kg: line.qtyKg,
        rate_per_kg: line.ratePerKg,
      })),
    );
  };

  const updateLine = (id: string, patch: Partial<ReceiptLine>) => {
    syncLines(
      linesUi.map((line) => {
        if (line.id !== id) return line;
        let next = { ...line, ...patch };
        if (patch.categoryId) {
          next = applyCategoryToLine(next, cats.find((entry) => entry.id === patch.categoryId));
        } else {
          next.amount = lineAmount(next.qtyKg, next.ratePerKg);
        }
        return next;
      }),
    );
  };

  const submit = (post: boolean) => {
    form.transform((data) => ({ ...data, post }));
    const url = isEdit ? `/raw-material/receiving/${receipt!.id}` : "/raw-material/receiving";
    const method = isEdit ? "put" : "post";
    form[method](url, {
      onSuccess: () => toast.push({ tone: "success", title: post ? "Receipt posted" : "Draft saved" }),
      onError: (errors) =>
        toast.push({ tone: "danger", title: "Could not save", description: Object.values(errors).join(" ") }),
    });
  };

  const addPerson = (event: FormEvent) => {
    event.preventDefault();
    router.post(
      "/raw-material/receiving/person",
      { name: newPerson.name, phone: newPerson.phone },
      {
        onSuccess: (page) => {
          const flash = (page.props as { flash?: { createdPersonId?: number } }).flash;
          const id = flash?.createdPersonId;
          if (id) form.setData("person_id", id);
          setPersonModal(false);
          setNewPerson({ name: "", phone: "" });
        },
      },
    );
  };

  return (
    <>
      <FormPage
        title={isEdit ? `Edit ${receipt?.number}` : "New plastic receipt"}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Plastic Receiving", href: "/raw-material/receiving" },
          { label: isEdit ? receipt!.number : "New" },
        ]}
        actions={<OutlineButton href="/raw-material/receiving">Back</OutlineButton>}
      >
        <p className="text-xs font-medium text-[#0f766e]">MySQL persistence — stock posts on Post Receipt only.</p>
        {locked ? (
          <p className="mt-2 text-sm text-brand-danger">This receipt is not editable.</p>
        ) : (
          <form
            className="mt-4 space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              submit(false);
            }}
          >
            <FormSection title="Header">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Receipt date" htmlFor="date" error={form.errors.receipt_date as string}>
                  <Input
                    id="date"
                    type="date"
                    value={form.data.receipt_date}
                    onChange={(e) => form.setData("receipt_date", e.target.value)}
                  />
                </Field>
                <Field label="Supplier / person" htmlFor="person_id" error={form.errors.person_id as string} required>
                  <div className="flex gap-2">
                    <Select
                      id="person_id"
                      value={String(form.data.person_id)}
                      onChange={(e) => form.setData("person_id", Number(e.target.value))}
                    >
                      <option value="">Select person</option>
                      {people.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                          {person.phone ? ` · ${person.phone}` : ""}
                        </option>
                      ))}
                    </Select>
                    <OutlineButton type="button" onClick={() => setPersonModal(true)}>
                      <Plus className="h-4 w-4" />
                    </OutlineButton>
                  </div>
                </Field>
                <Field label="Vehicle / reference" htmlFor="vehicle">
                  <Input id="vehicle" value={form.data.vehicle_ref} onChange={(e) => form.setData("vehicle_ref", e.target.value)} />
                </Field>
                <Field label="Paid amount (PKR)" htmlFor="paid">
                  <Input
                    id="paid"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.data.paid_amount}
                    onChange={(e) => form.setData("paid_amount", Number(e.target.value))}
                  />
                </Field>
              </div>
              <Field label="Notes" htmlFor="notes">
                <Textarea id="notes" rows={2} value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} />
              </Field>
            </FormSection>

            <FormSection
              title="Material lines"
              actions={
                <SecondaryButton
                  type="button"
                  size="sm"
                  onClick={() => syncLines([...linesUi, { ...blankReceiptLine(cats), id: `line_${Date.now()}` }])}
                >
                  <Plus className="h-4 w-4" /> Add line
                </SecondaryButton>
              }
            >
              {linesUi.map((line, index) => (
                <div key={line.id} className="mb-4 rounded-card border border-brand-border p-4">
                  <p className="mb-2 text-sm font-semibold">Line {index + 1}</p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Category" htmlFor={`line-${line.id}-category`}>
                      <Select
                        id={`line-${line.id}-category`}
                        value={line.categoryId}
                        onChange={(e) => updateLine(line.id, { categoryId: e.target.value })}
                      >
                        {cats.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Color" htmlFor={`line-${line.id}-color`}>
                      <Input
                        id={`line-${line.id}-color`}
                        value={line.color}
                        onChange={(e) => updateLine(line.id, { color: e.target.value })}
                      />
                    </Field>
                    <Field label="KG" htmlFor={`line-${line.id}-qty`}>
                      <Input
                        id={`line-${line.id}-qty`}
                        type="number"
                        min={0}
                        step="0.001"
                        value={line.qtyKg || ""}
                        onChange={(e) => updateLine(line.id, { qtyKg: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label="Rate / KG" htmlFor={`line-${line.id}-rate`}>
                      <Input
                        id={`line-${line.id}-rate`}
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.ratePerKg || ""}
                        onChange={(e) => updateLine(line.id, { ratePerKg: Number(e.target.value) })}
                      />
                    </Field>
                  </div>
                  <p className="mt-2 text-sm text-brand-muted">
                    {line.sortedState} · Line amount {formatRs(line.amount)}
                  </p>
                  {linesUi.length > 1 ? (
                    <OutlineButton type="button" size="sm" className="mt-2" onClick={() => syncLines(linesUi.filter((l) => l.id !== line.id))}>
                      <Trash2 className="h-4 w-4" /> Remove
                    </OutlineButton>
                  ) : null}
                </div>
              ))}
            </FormSection>

            <div className="grid gap-3 sm:grid-cols-3">
              <SummaryTotals label="Total KG" value={`${formatKg(totals.totalKg)} KG`} />
              <SummaryTotals label="Total value" value={formatRs(totals.totalAmount)} />
              <SummaryTotals label="Outstanding" value={formatRs(outstanding)} />
            </div>

            <div className="flex flex-wrap gap-2">
              <SecondaryButton type="submit" disabled={form.processing}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" disabled={form.processing} onClick={() => setConfirmPost(true)}>
                Post receipt
              </PrimaryButton>
            </div>
            {formError ? <p className="text-sm text-brand-danger">{formError}</p> : null}
          </form>
        )}
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post receipt?"
        description="Posting creates stock lots and Khata entries. This cannot be undone except by cancellation."
        confirmLabel="Post"
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
        onCancel={() => setConfirmPost(false)}
      />

      {personModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102A43]/55 p-4">
          <form className="w-full max-w-md rounded-card bg-white p-6 shadow-pop" onSubmit={addPerson}>
            <h3 className="text-lg font-semibold">New supplier</h3>
            <Field label="Name" htmlFor="new-person-name" className="mt-4">
              <Input
                id="new-person-name"
                value={newPerson.name}
                onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                required
              />
            </Field>
            <Field label="Phone" htmlFor="new-person-phone" className="mt-2">
              <Input
                id="new-person-phone"
                value={newPerson.phone}
                onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
              />
            </Field>
            <div className="mt-4 flex justify-end gap-2">
              <OutlineButton type="button" onClick={() => setPersonModal(false)}>
                Cancel
              </OutlineButton>
              <PrimaryButton type="submit">Save person</PrimaryButton>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}

function SummaryTotals({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-brand-border bg-white px-4 py-3 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wide text-brand-muted">{label}</p>
      <p className="text-lg font-semibold text-brand-text">{value}</p>
    </div>
  );
}