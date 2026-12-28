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
import { lineFieldError } from "@/lib/formErrors";
import { t } from "@/lib/labels";
import { parseNumericInput } from "@/lib/numericInput";
import { simpleFieldError } from "@/lib/simpleFieldError";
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

  const errors = form.errors as Record<string, string | undefined>;
  const formError = errors.form ? simpleFieldError(errors.form) : errors.lines ? simpleFieldError(errors.lines) : undefined;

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
    const options = { onError: () => toast.push({ tone: "danger" as const, title: t("couldNotSavePurchase") }) };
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
          toast.push({ tone: "success", title: t("supplierAdded") });
        },
      },
    );
  };

  return (
    <>
      <FormPage
        title={purchase ? `${t("edit")} ${purchase.number}` : t("newDanaPurchaseForm")}
        description={t("danaPurchaseFormHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("danaPurchases"), href: "/dana/purchases" },
          { label: purchase ? purchase.number : t("new") },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/dana/purchases/${purchase?.id}`}>{t("backToDetail")}</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/dana/purchases">{t("cancel")}</OutlineButton>
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                {t("saveForLater")}
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
                {t("confirmPurchase")}
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title={t("purchaseHeader")}>
          <FormField
            id="purchase-date"
            label={t("purchaseDate")}
            type="date"
            required
            disabled={locked}
            value={form.data.purchase_date}
            onChange={(event) => form.setData("purchase_date", event.target.value)}
            error={errors.purchase_date}
          />
          <Field label={t("supplier")} htmlFor="person" required error={errors.person_id}>
            <SelectWithAdd addLabel={t("addPerson")} disabled={locked} onAdd={() => setPersonModal(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked}
                onChange={(event) => form.setData("person_id", event.target.value)}
              >
                <option value="">{t("selectSupplier")}</option>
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
            label={t("paidAmount")}
            type="text"
            inputMode="decimal"
            min="0"
            step="0.01"
            disabled={locked}
            value={paidAmount}
            onChange={(event) => setPaidAmount(event.target.value)}
            error={errors.paid_amount}
          />
        </FormSection>

        <FormSection
          title={t("items")}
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
                {t("addLine")}
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => {
              const categoryError = lineFieldError(errors, "lines", index, "category_id");
              const colorError = lineFieldError(errors, "lines", index, "color");
              const qtyError = lineFieldError(errors, "lines", index, "qty_kg");
              const rateError = lineFieldError(errors, "lines", index, "rate_per_kg");
              const category = goods.find((entry) => entry.id === line.category_id);
              const kgPerBag = usableKgPerBag(category?.kgPerBag, category?.isActive !== false);
              const hasSelection = Boolean(line.category_id);
              const bagsBlocked = kgPerBag == null;
              const bagsHint = bagsBlocked
                ? bagsModeBlockedHint("dana-category", hasSelection)
                : `${formatKg(kgPerBag)} ${t("kgPerBag")}`;

              return (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Field label={t("dataType")} htmlFor={`p-cat-${line.key}`} required hint={`${t("line")} ${index + 1}`} error={categoryError}>
                    <SelectWithAdd
                      addLabel={t("addDataType")}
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
                        <option value="">{t("selectDataType")}</option>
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
                  <Field label={t("color")} htmlFor={`p-color-${line.key}`} required error={colorError}>
                    <SelectWithAdd addLabel={t("addColor")} disabled={locked} onAdd={() => setColorModalLineKey(line.key)}>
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
                        <option value="">{t("selectColor")}</option>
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
                  <Field label={t("qtyMode")} htmlFor={`p-mode-${line.key}`}>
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
                      <option value="kg">{t("kg")}</option>
                      <option value="bags">{t("bags")}</option>
                    </Select>
                  </Field>
                  {bagsBlocked ? <p className="mt-1 text-xs text-brand-muted">{bagsHint}</p> : null}
                </div>
                {line.qty_mode === "bags" ? (
                  <div className="md:col-span-2">
                    <FormField
                      id={`p-bags-${line.key}`}
                      label={t("numberOfBags")}
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="0.001"
                      disabled={locked || bagsBlocked}
                      hint={bagsBlocked ? bagsHint : `= ${formatKg(parseNumericInput(line.qty_kg) || 0)} ${t("kg")}`}
                      error={qtyError}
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
                      label={t("kg")}
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="0.001"
                      disabled={locked}
                      error={qtyError}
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
                    <Field label={t("calculatedKg")} htmlFor={`p-calc-${line.key}`}>
                      <p id={`p-calc-${line.key}`} className="flex h-10 items-center tabular-nums font-semibold">
                        {formatKg(parseNumericInput(line.qty_kg) || 0)} {t("kg")}
                      </p>
                    </Field>
                  </div>
                ) : null}
                <div className="md:col-span-2">
                  <FormField
                    id={`p-rate-${line.key}`}
                    label={t("ratePerKg")}
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    error={rateError}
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
                    aria-label={`${t("remove")} ${t("line")} ${index + 1}`}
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
            {t("totalKg")} <span className="block font-semibold tabular-nums">{formatKg(totals.totalKg)} {t("kg")}</span>
          </p>
          <p className="text-sm">
            {t("totalValue")} <span className="block font-semibold tabular-nums">{formatPkr(totals.totalAmount)}</span>
          </p>
          <p className="text-sm">
            {t("paidAmount")} <span className="block font-semibold tabular-nums">{formatPkr(totals.paid)}</span>
          </p>
          <p className="text-sm">
            {t("stillToPay")} <span className="block font-semibold tabular-nums">{formatPkr(totals.outstanding)}</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title={t("confirmDanaPurchaseQuestion")}
        description={t("confirmDanaPurchaseHelp")}
        confirmLabel={t("confirmPurchase")}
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
          toast.push({ tone: "success", title: t("dataTypeAdded") });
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
          toast.push({ tone: "success", title: t("colorAdded") });
        }}
      />

      {personModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102A43]/55 p-4">
          <form className="w-full max-w-md rounded-card bg-white p-6 shadow-pop" onSubmit={addSupplier}>
            <h3 className="text-lg font-semibold">{t("newSupplier")}</h3>
            <Field label={t("name")} htmlFor="purchase-new-person-name" className="mt-4">
              <Input
                id="purchase-new-person-name"
                value={newPerson.name}
                onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                required
                autoFocus
              />
            </Field>
            <Field label={t("phone")} htmlFor="purchase-new-person-phone" className="mt-2">
              <Input
                id="purchase-new-person-phone"
                value={newPerson.phone}
                onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
              />
            </Field>
            <div className="mt-4 flex justify-end gap-2">
              <OutlineButton type="button" onClick={() => setPersonModal(false)}>
                {t("cancel")}
              </OutlineButton>
              <PrimaryButton type="submit" processing={mutationBusy}>{t("savePerson")}</PrimaryButton>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
