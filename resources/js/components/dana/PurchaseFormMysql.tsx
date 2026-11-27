import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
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
import { formatKg, formatPkr } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { DanaCategoryOption } from "./danaProductionTypes";

type PurchaseDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  notes: string | null;
  paidAmount: number;
  status: string;
  lines: { id: number; categoryId: number; color: string; qtyKg: number; ratePerKg: number }[];
};

type Line = { key: string; category_id: number | ""; color: string; qty_kg: number; rate_per_kg: number };

type Props = {
  purchase: PurchaseDetail | null;
  people: { id: number; name: string; phone?: string }[];
  categories: DanaCategoryOption[];
};

function newKey() {
  return `pline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function PurchaseFormMysql({ purchase, people, categories }: Props) {
  const toast = useToast();
  const locked = purchase?.status === "posted" || purchase?.status === "cancelled";
  const goods = categories.filter((entry) => entry.createsDanaStock);
  const [lines, setLines] = useState<Line[]>(
    purchase?.lines.length
      ? purchase.lines.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          color: line.color,
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
        }))
      : [{ key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: 0, rate_per_kg: 0 }],
  );
  const [confirmPost, setConfirmPost] = useState(false);
  const [personName, setPersonName] = useState("");

  const form = useForm({
    purchase_date: purchase?.date ?? todayIsoDate(),
    person_id: purchase?.personId ? String(purchase.personId) : "",
    notes: purchase?.notes ?? "",
    paid_amount: purchase?.paidAmount ?? 0,
    post: false,
  });

  const totals = useMemo(() => {
    const totalKg = lines.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const totalAmount = lines.reduce((sum, line) => sum + (Number(line.qty_kg) || 0) * (Number(line.rate_per_kg) || 0), 0);
    return { totalKg, totalAmount, outstanding: Math.max(totalAmount - (Number(form.data.paid_amount) || 0), 0) };
  }, [lines, form.data.paid_amount]);

  const formError = (form.errors as Record<string, string | undefined>).form;

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      post,
      lines: lines
        .filter((line) => line.category_id && line.qty_kg > 0)
        .map((line) => ({
          category_id: Number(line.category_id),
          color: line.color,
          qty_kg: line.qty_kg,
          rate_per_kg: line.rate_per_kg,
        })),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save purchase" }) };
    if (purchase) {
      form.put(`/dana/purchases/${purchase.id}`, options);
    } else {
      form.post("/dana/purchases", options);
    }
  };

  const addSupplier = () => {
    if (!personName.trim()) return;
    router.post(
      "/dana/purchases/person",
      { name: personName.trim() },
      {
        preserveScroll: true,
        onSuccess: () => setPersonName(""),
      },
    );
  };

  return (
    <>
      <FormPage
        title={purchase ? `Edit ${purchase.number}` : "New Dana purchase"}
        description="Purchased Dana is kept distinct from manufactured Dana. Scrap cannot be purchased into inventory."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
          { label: purchase ? purchase.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/dana/purchases/${purchase?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/dana/purchases">Cancel</OutlineButton>
              <SecondaryButton type="button" disabled={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" disabled={form.processing} onClick={() => setConfirmPost(true)}>
                Post purchase
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Purchase header">
          <FormField
            id="purchase-date"
            label="Purchase date"
            type="date"
            required
            disabled={locked}
            value={form.data.purchase_date}
            onChange={(event) => form.setData("purchase_date", event.target.value)}
          />
          <Field label="Supplier" htmlFor="person" required>
            <Select
              id="person"
              value={form.data.person_id}
              disabled={locked}
              onChange={(event) => form.setData("person_id", event.target.value)}
            >
              <option value="">Select supplier</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </Select>
          </Field>
          {!locked ? (
            <div className="flex items-end gap-2">
              <FormField
                id="new-supplier"
                label="Add supplier"
                value={personName}
                onChange={(event) => setPersonName(event.target.value)}
              />
              <OutlineButton type="button" onClick={addSupplier}>
                Add
              </OutlineButton>
            </div>
          ) : null}
          <FormField
            id="paid"
            label="Paid now"
            type="number"
            min="0"
            step="0.01"
            disabled={locked}
            value={form.data.paid_amount}
            onChange={(event) => form.setData("paid_amount", Number(event.target.value) || 0)}
          />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="purchase-notes">
              <Textarea
                id="purchase-notes"
                disabled={locked}
                value={form.data.notes ?? ""}
                onChange={(event) => form.setData("notes", event.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Lines"
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    { key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: 0, rate_per_kg: 0 },
                  ])
                }
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Line ${index + 1}`} htmlFor={`p-cat-${line.key}`} required>
                    <Select
                      id={`p-cat-${line.key}`}
                      value={line.category_id}
                      disabled={locked}
                      onChange={(event) => {
                        const category = goods.find((entry) => String(entry.id) === event.target.value);
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  category_id: event.target.value ? Number(event.target.value) : "",
                                  color: category?.defaultColor ?? entry.color,
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      <option value="">Dana type</option>
                      {goods.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`p-color-${line.key}`}
                    label="Color"
                    disabled={locked}
                    value={line.color}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) => (entry.key === line.key ? { ...entry, color: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`p-qty-${line.key}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`p-rate-${line.key}`}
                    label="Rate / KG"
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.rate_per_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, rate_per_kg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || lines.length === 1}
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-3">
          <p className="text-sm">
            Total KG <span className="block font-semibold tabular-nums">{formatKg(totals.totalKg)} KG</span>
          </p>
          <p className="text-sm">
            Total value <span className="block font-semibold tabular-nums">{formatPkr(totals.totalAmount)}</span>
          </p>
          <p className="text-sm">
            Outstanding <span className="block font-semibold tabular-nums">{formatPkr(totals.outstanding)}</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this Dana purchase?"
        description={`This will add ${formatKg(totals.totalKg)} KG of purchased Dana and post ${formatPkr(totals.totalAmount)} to supplier khata.`}
        confirmLabel="Post purchase"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
      />
    </>
  );
}
