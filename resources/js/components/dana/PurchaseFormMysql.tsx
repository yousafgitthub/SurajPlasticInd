import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { QuickAddColorModal } from "@/components/masters/QuickAddColorModal";
import { QuickAddDanaCategoryModal } from "@/components/masters/QuickAddDanaCategoryModal";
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
  SelectWithAdd,
  useToast,
} from "@/components/ui";
import { bagsModeBlockedHint, bagsToKg, usableKgPerBag, type QtyMode } from "@/lib/bagQuantity";
import { formatKg, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { parseNumericInput } from "@/lib/numericInput";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { DanaCategoryOption, DanaMaterialColorOption } from "./danaProductionTypes";

type PurchaseDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  paidAmount: number;
  status: string;
  lines: { id: number; categoryId: number; color: string; qtyBags?: number; qtyKg: number; ratePerKg: number }[];
};

type Line = {
  key: string;
  category_id: number | "";
  color: string;
  qty_mode: QtyMode;
  bag_count: number | string;
  qty_kg: number | string;
  rate_per_kg: number | string;
};

type Props = {
  purchase: PurchaseDetail | null;
  people: { id: number; name: string; phone?: string }[];
  categories: DanaCategoryOption[];
  colors: DanaMaterialColorOption[];
};

function colorSelectValue(colorName: string, colors: DanaMaterialColorOption[]) {
  const match = colors.find((entry) => entry.name === colorName);
  return match ? String(match.id) : "";
}

function newKey() {
  return `pline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function PurchaseFormMysql({ purchase, people, categories, colors }: Props) {
  const toast = useToast();
  const locked = purchase?.status === "posted" || purchase?.status === "cancelled";
  const goods = categories.filter((entry) => entry.createsDanaStock);
  const [lines, setLines] = useState<Line[]>(
    purchase?.lines.length
      ? purchase.lines.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          color: line.color,
          qty_mode: "kg" as QtyMode,
          bag_count: "",
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
        }))
      : [
          {
            key: newKey(),
            category_id: goods[0]?.id ?? "",
            color: goods[0]?.defaultColor ?? "",
            qty_mode: "kg",
            bag_count: "",
            qty_kg: "",
            rate_per_kg: "",
          },
        ],
  );
  const mutationBusy = useMutationBusy();
  const [confirmPost, setConfirmPost] = useState(false);
  const [personModal, setPersonModal] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", phone: "" });
  const [danaCategoryModalLineKey, setDanaCategoryModalLineKey] = useState<string | null>(null);
  const [colorModalLineKey, setColorModalLineKey] = useState<string | null>(null);

  const form = useForm({
    purchase_date: purchase?.date ?? todayIsoDate(),
    person_id: purchase?.personId ? String(purchase.personId) : "",
    post: false,
  });
  const [paidAmount, setPaidAmount] = useState(
    purchase?.paidAmount != null && purchase.paidAmount !== 0 ? String(purchase.paidAmount) : "",
  );

  const totals = useMemo(() => {
    const totalKg = lines.reduce((sum, line) => sum + (parseNumericInput(line.qty_kg) || 0), 0);
    const totalAmount = lines.reduce(
      (sum, line) => sum + (parseNumericInput(line.qty_kg) || 0) * (parseNumericInput(line.rate_per_kg) || 0),
      0,
    );
    const paid = parseNumericInput(paidAmount);
    return { totalKg, totalAmount, paid, outstanding: Math.max(totalAmount - paid, 0) };
  }, [lines, paidAmount]);

  const formError = (form.errors as Record<string, string | undefined>).form;

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      paid_amount: parseNumericInput(paidAmount),
      post,
      lines: lines
        .filter((line) => line.category_id && parseNumericInput(line.qty_kg) > 0)
        .map((line) => ({
          category_id: Number(line.category_id),
          color: line.color,
          qty_bags: 0,
          qty_kg: parseNumericInput(line.qty_kg),
          rate_per_kg: parseNumericInput(line.rate_per_kg),
        })),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save purchase" }) };
    if (purchase) {
      form.put(`/dana/purchases/${purchase.id}`, options);
    } else {
      form.post("/dana/purchases", options);
    }
  };

  const addSupplier = (event: FormEvent) => {
    event.preventDefault();
    router.post(
      "/dana/purchases/person",
      { name: newPerson.name, phone: newPerson.phone },
      {
        preserveState: true,
        preserveScroll: true,
        only: ["people", "flash"],
        onSuccess: (page) => {
          const flash = (page.props as { flash?: { createdPersonId?: number } }).flash;
          const id = flash?.createdPersonId;
          if (id) form.setData("person_id", String(id));
          setPersonModal(false);
          setNewPerson({ name: "", phone: "" });
          toast.push({ tone: "success", title: "Supplier added" });
        },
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
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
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
            <SelectWithAdd addLabel="Add person" disabled={locked} onAdd={() => setPersonModal(true)}>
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
            </SelectWithAdd>
          </Field>
          <FormField
            id="paid"
            label="Paid amount"
            type="text"
            inputMode="decimal"
            min="0"
            step="0.01"
            disabled={locked}
            value={paidAmount}
            onChange={(event) => setPaidAmount(event.target.value)}
          />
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
                    {
                      key: newKey(),
                      category_id: goods[0]?.id ?? "",
                      color: goods[0]?.defaultColor ?? "",
                      qty_mode: "kg",
                      bag_count: "",
                      qty_kg: "",
                      rate_per_kg: "",
                    },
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
            {lines.map((line, index) => {
              const category = goods.find((entry) => entry.id === line.category_id);
              const kgPerBag = usableKgPerBag(category?.kgPerBag, category?.isActive !== false);
              const hasSelection = Boolean(line.category_id);
              const bagsBlocked = kgPerBag == null;
              const bagsHint = bagsBlocked
                ? bagsModeBlockedHint("dana-category", hasSelection)
                : `${formatKg(kgPerBag)} KG per bag`;

              return (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Field label="Data type" htmlFor={`p-cat-${line.key}`} required hint={`Line ${index + 1}`}>
                    <SelectWithAdd
                      addLabel="Add data type"
                      disabled={locked}
                      onAdd={() => setDanaCategoryModalLineKey(line.key)}
                    >
                      <Select
                        id={`p-cat-${line.key}`}
                        value={line.category_id}
                        disabled={locked}
                        onChange={(event) => {
                          const next = goods.find((entry) => String(entry.id) === event.target.value);
                          const nextKg = usableKgPerBag(next?.kgPerBag, next?.isActive !== false);
                          setLines((current) =>
                            current.map((entry) =>
                              entry.key === line.key
                                ? {
                                    ...entry,
                                    category_id: event.target.value ? Number(event.target.value) : "",
                                    color: next?.defaultColor ?? entry.color,
                                    qty_mode: nextKg == null ? "kg" : entry.qty_mode,
                                    bag_count: nextKg == null ? "" : entry.bag_count,
                                    qty_kg:
                                      entry.qty_mode === "bags" && nextKg != null && parseNumericInput(entry.bag_count) > 0
                                        ? bagsToKg(parseNumericInput(entry.bag_count), nextKg)
                                        : entry.qty_kg,
                                  }
                                : entry,
                            ),
                          );
                        }}
                      >
                        <option value="">Select data type</option>
                        {goods.map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {entry.name}
                          </option>
                        ))}
                      </Select>
                    </SelectWithAdd>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Color" htmlFor={`p-color-${line.key}`} required>
                    <SelectWithAdd addLabel="Add color" disabled={locked} onAdd={() => setColorModalLineKey(line.key)}>
                      <Select
                        id={`p-color-${line.key}`}
                        value={colorSelectValue(line.color, colors)}
                        disabled={locked}
                        onChange={(event) => {
                          const color = colors.find((entry) => String(entry.id) === event.target.value);
                          setLines((current) =>
                            current.map((entry) =>
                              entry.key === line.key ? { ...entry, color: color?.name ?? "" } : entry,
                            ),
                          );
                        }}
                      >
                        <option value="">Select color</option>
                        {colors.map((color) => (
                          <option key={color.id} value={color.id}>
                            {color.name}
                          </option>
                        ))}
                      </Select>
                    </SelectWithAdd>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Qty mode" htmlFor={`p-mode-${line.key}`}>
                    <Select
                      id={`p-mode-${line.key}`}
                      value={line.qty_mode}
                      disabled={locked}
                      onChange={(event) => {
                        const mode = event.target.value as QtyMode;
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  qty_mode: mode,
                                  bag_count: mode === "kg" ? "" : entry.bag_count,
                                  qty_kg: mode === "bags" && bagsBlocked ? "" : entry.qty_kg,
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      <option value="kg">KG</option>
                      <option value="bags">Bags</option>
                    </Select>
                  </Field>
                  {bagsBlocked ? <p className="mt-1 text-xs text-brand-muted">{bagsHint}</p> : null}
                </div>
                {line.qty_mode === "bags" ? (
                  <div className="md:col-span-2">
                    <FormField
                      id={`p-bags-${line.key}`}
                      label="Number of bags"
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="0.001"
                      disabled={locked || bagsBlocked}
                      hint={bagsBlocked ? bagsHint : `= ${formatKg(parseNumericInput(line.qty_kg) || 0)} KG`}
                      value={line.bag_count || ""}
                      onChange={(event) => {
                        const bags = parseNumericInput(event.target.value);
                        const nextKg = kgPerBag != null && bags > 0 ? bagsToKg(bags, kgPerBag) : "";
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? { ...entry, bag_count: event.target.value, qty_kg: nextKg === "" ? "" : nextKg }
                              : entry,
                          ),
                        );
                      }}
                    />
                  </div>
                ) : (
                  <div className="md:col-span-2">
                    <FormField
                      id={`p-qty-${line.key}`}
                      label="KG"
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="0.001"
                      disabled={locked}
                      value={line.qty_kg || ""}
                      onChange={(event) =>
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key ? { ...entry, qty_kg: event.target.value, bag_count: "" } : entry,
                          ),
                        )
                      }
                    />
                  </div>
                )}
                {line.qty_mode === "bags" ? (
                  <div className="md:col-span-2">
                    <Field label="Calculated KG" htmlFor={`p-calc-${line.key}`}>
                      <p id={`p-calc-${line.key}`} className="flex h-10 items-center tabular-nums font-semibold">
                        {formatKg(parseNumericInput(line.qty_kg) || 0)} KG
                      </p>
                    </Field>
                  </div>
                ) : null}
                <div className="md:col-span-2">
                  <FormField
                    id={`p-rate-${line.key}`}
                    label="Rate"
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.rate_per_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, rate_per_kg: event.target.value } : entry,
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
              );
            })}
          </div>
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-4">
          <p className="text-sm">
            Total quantity <span className="block font-semibold tabular-nums">{formatKg(totals.totalKg)} KG</span>
          </p>
          <p className="text-sm">
            Total purchase amount <span className="block font-semibold tabular-nums">{formatPkr(totals.totalAmount)}</span>
          </p>
          <p className="text-sm">
            Paid amount <span className="block font-semibold tabular-nums">{formatPkr(totals.paid)}</span>
          </p>
          <p className="text-sm">
            Remaining payable <span className="block font-semibold tabular-nums">{formatPkr(totals.outstanding)}</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this Dana purchase?"
        description={`This will add ${formatKg(totals.totalKg)} KG of purchased Dana and post ${formatPkr(totals.totalAmount)} to supplier khata.`}
        confirmLabel="Post purchase"
        tone="primary"
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />

      <QuickAddDanaCategoryModal
        open={danaCategoryModalLineKey !== null}
        purpose="good"
        inertiaOnly={["categories", "flash"]}
        onClose={() => setDanaCategoryModalLineKey(null)}
        onCreated={(id, nextCategories) => {
          const lineKey = danaCategoryModalLineKey;
          setDanaCategoryModalLineKey(null);
          if (!lineKey) return;
          const palette = nextCategories ?? categories;
          const created = palette.find((entry) => entry.id === id);
          setLines((current) =>
            current.map((entry) =>
              entry.key === lineKey
                ? { ...entry, category_id: id, color: created?.defaultColor ?? entry.color }
                : entry,
            ),
          );
          toast.push({ tone: "success", title: "Data type added" });
        }}
      />

      <QuickAddColorModal
        open={colorModalLineKey !== null}
        inertiaOnly={["colors", "flash"]}
        onClose={() => setColorModalLineKey(null)}
        onCreated={(id, nextColors) => {
          const lineKey = colorModalLineKey;
          setColorModalLineKey(null);
          if (!lineKey) return;
          const palette = nextColors ?? colors;
          const created = palette.find((entry) => entry.id === id);
          setLines((current) =>
            current.map((entry) => (entry.key === lineKey ? { ...entry, color: created?.name ?? entry.color } : entry)),
          );
          toast.push({ tone: "success", title: "Color added" });
        }}
      />

      {personModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102A43]/55 p-4">
          <form className="w-full max-w-md rounded-card bg-white p-6 shadow-pop" onSubmit={addSupplier}>
            <h3 className="text-lg font-semibold">New supplier</h3>
            <Field label="Name" htmlFor="purchase-new-person-name" className="mt-4">
              <Input
                id="purchase-new-person-name"
                value={newPerson.name}
                onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                required
                autoFocus
              />
            </Field>
            <Field label="Phone" htmlFor="purchase-new-person-phone" className="mt-2">
              <Input
                id="purchase-new-person-phone"
                value={newPerson.phone}
                onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
              />
            </Field>
            <div className="mt-4 flex justify-end gap-2">
              <OutlineButton type="button" onClick={() => setPersonModal(false)}>
                Cancel
              </OutlineButton>
              <PrimaryButton type="submit" processing={mutationBusy}>Save person</PrimaryButton>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
