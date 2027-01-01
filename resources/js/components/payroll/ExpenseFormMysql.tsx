import { useForm, usePage } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FormPage } from "@/components/patterns/FormPage";
import { QuickAddExpenseCategoryModal } from "@/components/masters/QuickAddExpenseCategoryModal";
import { QuickAddExpenseItemModal } from "@/components/masters/QuickAddExpenseItemModal";
import { QuickAddHallModal } from "@/components/masters/QuickAddHallModal";
import { QuickAddPersonModal } from "@/components/masters/QuickAddPersonModal";
import {
  ConfirmationDialog,
  Field,
  Input,
  OutlineButton,
  PrimaryButton,
  SearchableSelect,
  Select,
  useToast,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { parseNumericInput } from "@/lib/numericInput";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import { t } from "@/lib/labels";

type Option = { id: number | string; name: string };
type ExpenseItemOption = { id: number | string; name: string; category_id: number };

type ExpenseLine = {
  key: string;
  itemId: string;
  name: string;
  qty: string;
  unit: string;
  rate: string;
};

type Props = {
  categories: Option[];
  expenseItems?: ExpenseItemOption[];
  halls: Option[];
  people?: Option[];
};

const KITCHEN_UNITS = ["kg", "g", "litre", "ml", "pcs", "pack", "dozen", "bag", "box", "job"] as const;
const BILL_UNITS = ["bill", "month", "kWh", "unit", "pcs", "metre", "job"] as const;
const MAINTENANCE_UNITS = ["job", "visit", "pcs", "sqft", "hour", "metre"] as const;
const REPAIR_UNITS = ["pcs", "job", "visit", "hour", "set"] as const;
const OTHER_UNITS = ["pcs", "job", "bill", "month", "kg", "litre", "pack"] as const;

const ITEM_DEFAULT_UNITS: Record<string, string> = {
  "floor tiles": "pcs",
  utensils: "pcs",
  "cooking equipment": "pcs",
  "gas cylinder": "pcs",
  "kitchen maintenance": "job",
  other: "pcs",
  "electricity bill": "bill",
  wiring: "metre",
  switches: "pcs",
  "electrical repairs": "job",
  "gas bill": "bill",
  cylinder: "pcs",
  "building repair": "job",
  plumbing: "job",
  painting: "job",
  "machine parts": "pcs",
  "service call": "visit",
  miscellaneous: "pcs",
};

function categoryKey(categoryName?: string) {
  return (categoryName ?? "").trim().toLowerCase();
}

function unitsForCategory(categoryName?: string): string[] {
  const key = categoryKey(categoryName);
  if (key === "kitchen") return [...KITCHEN_UNITS];
  if (key === "electricity" || key === "gas") return [...BILL_UNITS];
  if (key === "maintenance") return [...MAINTENANCE_UNITS];
  if (key === "machine repair") return [...REPAIR_UNITS];
  return [...OTHER_UNITS];
}

function defaultUnitForCategory(categoryName?: string) {
  const key = categoryKey(categoryName);
  if (key === "kitchen") return "kg";
  if (key === "electricity" || key === "gas") return "bill";
  if (key === "maintenance" || key === "machine repair") return "job";
  return "pcs";
}

function defaultUnitForItem(itemName: string, categoryName?: string) {
  const mapped = ITEM_DEFAULT_UNITS[itemName.trim().toLowerCase()];
  const allowed = unitsForCategory(categoryName);
  if (mapped && allowed.includes(mapped)) return mapped;
  return defaultUnitForCategory(categoryName);
}

function newLine(partial: Partial<ExpenseLine> = {}, fallbackUnit = "kg"): ExpenseLine {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    itemId: "",
    name: "",
    qty: "",
    unit: fallbackUnit,
    rate: "",
    ...partial,
  };
}

function lineAmount(line: ExpenseLine) {
  return parseNumericInput(line.qty) * parseNumericInput(line.rate);
}

function isFilledLine(line: ExpenseLine) {
  return line.name.trim() !== "" && lineAmount(line) > 0;
}

function formatPlainAmount(value: number) {
  if (!value) return "0";
  const fractionDigits = Math.round(Math.abs(value) * 100) % 100 === 0 ? 0 : 2;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  });
}

function composeDescription(lines: ExpenseLine[], notes: string) {
  const summary = lines
    .filter(isFilledLine)
    .map((line) => {
      const qty = line.qty.trim() || "0";
      const rate = line.rate.trim() || "0";
      return `${line.name.trim()} ${qty} ${line.unit} @ ${rate} = ${formatPlainAmount(lineAmount(line))}`;
    })
    .join("; ");
  const note = notes.trim();
  if (summary && note) return `${summary} — ${note}`.slice(0, 500);
  return (summary || note).slice(0, 500);
}

export function ExpenseFormMysql({ categories, expenseItems = [], halls, people = [] }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const nameRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const page = usePage<{
    categories?: Option[];
    expenseItems?: ExpenseItemOption[];
    halls?: Option[];
    people?: Option[];
    errors?: Record<string, string>;
  }>();

  const categoryList = page.props.categories?.length ? page.props.categories : categories;
  const itemList = page.props.expenseItems?.length ? page.props.expenseItems : expenseItems;
  const hallList = page.props.halls?.length ? page.props.halls : halls;
  const peopleList = page.props.people?.length ? page.props.people : people;

  const [confirmPost, setConfirmPost] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [hallModalOpen, setHallModalOpen] = useState(false);
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const initialCategoryName = categoryList[0]?.name;
  const [lines, setLines] = useState<ExpenseLine[]>([newLine({}, defaultUnitForCategory(initialCategoryName))]);

  const form = useForm({
    expense_date: todayIsoDate(),
    category_id: categoryList[0] ? String(categoryList[0].id) : "",
    expense_item_id: "",
    person_id: "",
    hall_ref: hallList[0] ? String(hallList[0].id) : "general",
    amount: "",
    paid_amount: "",
    payment_method: "cash",
    description: "",
    attachment_name: "",
    post: false,
  });

  const formError =
    (form.errors as Record<string, string | undefined>).form ??
    page.props.errors?.form ??
    form.errors.paid_amount ??
    form.errors.expense_item_id ??
    form.errors.amount;

  const filledLines = useMemo(() => lines.filter(isFilledLine), [lines]);
  const totalAmount = useMemo(
    () => filledLines.reduce((sum, line) => sum + lineAmount(line), 0),
    [filledLines],
  );
  const paidAmount = form.data.paid_amount === "" ? totalAmount : parseNumericInput(form.data.paid_amount);
  const remainingAmount = Math.max(totalAmount - paidAmount, 0);

  const categoryOptions = useMemo(
    () => categoryList.map((item) => ({ value: String(item.id), label: item.name })),
    [categoryList],
  );
  const selectedCategoryName = useMemo(
    () => categoryList.find((item) => String(item.id) === form.data.category_id)?.name,
    [categoryList, form.data.category_id],
  );
  const itemsForCategory = useMemo(() => {
    if (!form.data.category_id) return [] as ExpenseItemOption[];
    const categoryId = Number(form.data.category_id);
    return itemList.filter((item) => Number(item.category_id) === categoryId);
  }, [itemList, form.data.category_id]);
  const unitOptions = useMemo(() => unitsForCategory(selectedCategoryName), [selectedCategoryName]);
  const hallOptions = useMemo(
    () => hallList.map((item) => ({ value: String(item.id), label: item.name })),
    [hallList],
  );
  const peopleOptions = useMemo(
    () => [
      { value: "", label: t("noPerson") },
      ...peopleList.map((item) => ({ value: String(item.id), label: item.name })),
    ],
    [peopleList],
  );

  const resolveItemId = (name: string, currentId = "") => {
    if (currentId) {
      const current = itemsForCategory.find((item) => String(item.id) === currentId);
      if (current && current.name.toLowerCase() === name.trim().toLowerCase()) return currentId;
    }
    const match = itemsForCategory.find((item) => item.name.toLowerCase() === name.trim().toLowerCase());
    return match ? String(match.id) : "";
  };

  const updateLine = (key: string, patch: Partial<ExpenseLine>) => {
    setLines((current) =>
      current.map((line) => {
        if (line.key !== key) return line;
        const next = { ...line, ...patch };
        if (patch.name !== undefined) {
          next.itemId = resolveItemId(patch.name, next.itemId);
          if (patch.unit === undefined && next.itemId) {
            next.unit = defaultUnitForItem(patch.name, selectedCategoryName);
          }
        }
        return next;
      }),
    );
  };

  const addLine = (partial: Partial<ExpenseLine> = {}, focus = true) => {
    const line = newLine(partial, defaultUnitForCategory(selectedCategoryName));
    setLines((current) => [...current, line]);
    if (focus) {
      window.setTimeout(() => nameRefs.current[line.key]?.focus(), 0);
    }
    return line;
  };

  const addCatalogItem = (item: ExpenseItemOption) => {
    setLines((current) => {
      const emptyIndex = current.findIndex((line) => !line.name.trim() && !line.qty && !line.rate);
      const nextLine = newLine({
        itemId: String(item.id),
        name: item.name,
        qty: "1",
        unit: defaultUnitForItem(item.name, selectedCategoryName),
      });
      if (emptyIndex >= 0) {
        const copy = [...current];
        copy[emptyIndex] = { ...copy[emptyIndex], ...nextLine, key: copy[emptyIndex].key };
        window.setTimeout(() => nameRefs.current[copy[emptyIndex].key]?.focus(), 0);
        return copy;
      }
      window.setTimeout(() => nameRefs.current[nextLine.key]?.focus(), 0);
      return [...current, nextLine];
    });
  };

  const removeLine = (key: string) => {
    setLines((current) =>
      current.length === 1
        ? [newLine({}, defaultUnitForCategory(selectedCategoryName))]
        : current.filter((line) => line.key !== key),
    );
  };

  const onCategoryChange = (value: string) => {
    form.setData("category_id", value);
    form.setData("expense_item_id", "");
    const nextCategoryName = categoryList.find((item) => String(item.id) === value)?.name;
    setLines([newLine({}, defaultUnitForCategory(nextCategoryName))]);
  };

  const uniqueCatalogIds = (source: ExpenseLine[]) => {
    const ids = [
      ...new Set(
        source
          .filter(isFilledLine)
          .map((line) => resolveItemId(line.name, line.itemId))
          .filter(Boolean),
      ),
    ];
    return ids;
  };

  const submit = (post: boolean) => {
    const total = totalAmount || 0;
    const paid = form.data.paid_amount === "" ? total : parseNumericInput(form.data.paid_amount);
    if (total <= 0) {
      toast.push({ tone: "danger", title: t("enterExpenseLineAmount") });
      return;
    }
    if (paid - total > 0.01) {
      toast.push({ tone: "danger", title: t("paidMoreThanTotal") });
      return;
    }
    const catalogIds = uniqueCatalogIds(lines);
    form.transform((data) => ({
      ...data,
      amount: total,
      paid_amount: paid,
      person_id: data.person_id || null,
      expense_item_id: catalogIds.length === 1 ? catalogIds[0] : null,
      description: composeDescription(lines, notes),
      post,
    }));
    form.post("/people/expenses", {
      onSuccess: () => toast.push({ tone: "success", title: post ? t("expensePosted") : t("draftSaved") }),
      onError: () => toast.push({ tone: "danger", title: t("couldNotSaveExpense") }),
    });
  };

  const itemsTitle = selectedCategoryName
    ? `${selectedCategoryName} ${t("items").toLowerCase()}`
    : t("expenseItems");

  return (
    <>
      <FormPage
        className="expense-entry-page"
        showAccent={false}
        title={t("addExpense")}
        description={t("unpaidExpenseKhataHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("peopleAndFinance") },
          { label: t("expenses"), href: "/people/expenses" },
          { label: t("new") },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          <>
            <OutlineButton href="/people/expenses">{t("cancel")}</OutlineButton>
            <OutlineButton type="button" processing={busy || form.processing} onClick={() => submit(false)}>
              {t("saveForLater")}
            </OutlineButton>
            <PrimaryButton
              type="button"
              processing={busy || form.processing}
              onClick={() => setConfirmPost(true)}
            >
              {t("saveExpense")}
            </PrimaryButton>
          </>
        }
      >
        <section className="expense-card">
          <div className="expense-header-grid">
            <Field label={t("date")} htmlFor="ex-date" required error={form.errors.expense_date}>
              <Input
                id="ex-date"
                type="date"
                required
                value={form.data.expense_date}
                aria-invalid={form.errors.expense_date ? true : undefined}
                onChange={(event) => form.setData("expense_date", event.target.value)}
              />
            </Field>
            <Field label={t("category")} htmlFor="ex-cat" required error={form.errors.category_id}>
              <SearchableSelect
                id="ex-cat"
                value={form.data.category_id}
                onChange={onCategoryChange}
                options={categoryOptions}
                placeholder={t("selectCategory")}
                emptyTitle={t("noCategories")}
                addOption={{ label: t("addExpenseCategory"), onClick: () => setCategoryModalOpen(true) }}
              />
            </Field>
            <Field label={t("hall")} htmlFor="ex-hall" required error={form.errors.hall_ref}>
              <SearchableSelect
                id="ex-hall"
                value={form.data.hall_ref}
                onChange={(value) => form.setData("hall_ref", value)}
                options={hallOptions}
                placeholder={t("selectHall")}
                addOption={{ label: t("addProductionHall"), onClick: () => setHallModalOpen(true) }}
              />
            </Field>
            <Field label={t("payee")} htmlFor="ex-person" error={form.errors.person_id}>
              <SearchableSelect
                id="ex-person"
                value={form.data.person_id}
                onChange={(value) => form.setData("person_id", value)}
                options={peopleOptions}
                placeholder={t("noPerson")}
                addOption={{ label: t("addPerson"), onClick: () => setPersonModalOpen(true) }}
              />
            </Field>
          </div>
        </section>

        <section className="expense-card expense-items-card">
          <div className="expense-items-head">
            <h2 className="expense-card-title">{itemsTitle}</h2>
            <p className="expense-items-hint">{t("tapItemToAddLine")}</p>
          </div>
          {itemsForCategory.length ? (
            <div className="expense-item-chips">
              {itemsForCategory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="expense-item-chip"
                  onClick={() => addCatalogItem(item)}
                >
                  + {item.name}
                </button>
              ))}
              <button type="button" className="expense-item-chip expense-item-chip-add" onClick={() => setItemModalOpen(true)}>
                + {t("addExpenseItem")}
              </button>
            </div>
          ) : (
            <div className="expense-item-chips">
              <p className="expense-items-empty">
                {form.data.category_id ? t("noItemsForCategory") : t("selectCategoryFirst")}
              </p>
              {form.data.category_id ? (
                <button type="button" className="expense-item-chip expense-item-chip-add" onClick={() => setItemModalOpen(true)}>
                  + {t("addExpenseItem")}
                </button>
              ) : null}
            </div>
          )}

          <div className="expense-lines-wrap">
            <div className="expense-lines-head" aria-hidden>
              <span>#</span>
              <span>{t("item")}</span>
              <span>{t("quantity")}</span>
              <span>{t("unit")}</span>
              <span>{t("ratePkr")}</span>
              <span>{t("amountPkr")}</span>
              <span />
            </div>
            {lines.map((line, index) => (
              <div key={line.key} className="expense-line">
                <span className="expense-line-index">{index + 1}</span>
                <label className="expense-line-field">
                  <span className="expense-line-mobile-label">{t("item")}</span>
                  <Input
                    id={`ex-line-item-${line.key}`}
                    ref={(node) => {
                      nameRefs.current[line.key] = node;
                    }}
                    value={line.name}
                    placeholder={t("itemName")}
                    onChange={(event) => updateLine(line.key, { name: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      if (index === lines.length - 1) addLine();
                      else nameRefs.current[lines[index + 1]?.key]?.focus();
                    }}
                  />
                </label>
                <label className="expense-line-field">
                  <span className="expense-line-mobile-label">{t("quantity")}</span>
                  <Input
                    id={`ex-line-qty-${line.key}`}
                    inputMode="decimal"
                    value={line.qty}
                    placeholder="0"
                    onChange={(event) => updateLine(line.key, { qty: event.target.value })}
                  />
                </label>
                <label className="expense-line-field">
                  <span className="expense-line-mobile-label">{t("unit")}</span>
                  <Select
                    id={`ex-line-unit-${line.key}`}
                    value={line.unit}
                    onChange={(event) => updateLine(line.key, { unit: event.target.value })}
                  >
                    {unitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="expense-line-field">
                  <span className="expense-line-mobile-label">{t("ratePkr")}</span>
                  <Input
                    id={`ex-line-rate-${line.key}`}
                    inputMode="decimal"
                    value={line.rate}
                    placeholder="0"
                    onChange={(event) => updateLine(line.key, { rate: event.target.value })}
                  />
                </label>
                <div className="expense-line-field">
                  <span className="expense-line-mobile-label">{t("amountPkr")}</span>
                  <p className="expense-line-amount">{formatPlainAmount(lineAmount(line))}</p>
                </div>
                <button
                  type="button"
                  className="expense-line-remove"
                  aria-label={`${t("remove")} ${index + 1}`}
                  onClick={() => removeLine(line.key)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>

          <div className="expense-total-bar">
            <span>
              {t("total")} · {filledLines.length} {filledLines.length === 1 ? t("item").toLowerCase() : t("items").toLowerCase()}
            </span>
            <strong>{formatRs(totalAmount)}</strong>
          </div>
          <div className="expense-add-line-wrap">
            <OutlineButton type="button" onClick={() => addLine()}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("addNewLine")}
            </OutlineButton>
          </div>
        </section>

        <section className="expense-card">
          <div className="expense-notes-grid">
            <Field label={t("descriptionOptional")} htmlFor="ex-desc" error={form.errors.description}>
              <Input
                id="ex-desc"
                value={notes}
                placeholder={t("anyNoteAboutEntry")}
                onChange={(event) => setNotes(event.target.value)}
              />
            </Field>
            <Field label={`${t("receipt")} / ${t("reference")}`} htmlFor="ex-attach" error={form.errors.attachment_name}>
              <Input
                id="ex-attach"
                value={form.data.attachment_name}
                placeholder={t("optionalReceiptRef")}
                onChange={(event) => form.setData("attachment_name", event.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="expense-card">
          <h2 className="expense-card-title">{t("amountAndPayment")}</h2>
          <div className="expense-pay-grid">
            <div>
              <p className="field-label">{t("totalAmount")}</p>
              <p className="expense-pay-figure">{formatRs(totalAmount)}</p>
            </div>
            <Field
              label={t("paidAmount")}
              htmlFor="ex-paid"
              hint={t("leaveBlankFullyPaid")}
              error={form.errors.paid_amount}
            >
              <Input
                id="ex-paid"
                inputMode="decimal"
                value={form.data.paid_amount}
                aria-invalid={form.errors.paid_amount ? true : undefined}
                onChange={(event) => form.setData("paid_amount", event.target.value)}
              />
            </Field>
            <div>
              <p className="field-label">{t("stillToPay")}</p>
              <p className="expense-pay-figure">{formatRs(remainingAmount)}</p>
            </div>
            <Field label={t("paymentMethod")} htmlFor="ex-method" error={form.errors.payment_method}>
              <Select
                id="ex-method"
                value={form.data.payment_method}
                onChange={(event) => form.setData("payment_method", event.target.value)}
              >
                <option value="cash">{t("cash")}</option>
                <option value="bank">{t("bank")}</option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">Easypaisa</option>
                <option value="other">{t("other")}</option>
              </Select>
            </Field>
          </div>
        </section>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title={t("confirmExpenseQuestion")}
        description={t("confirmExpenseHelp")}
        confirmLabel={t("confirmExpense")}
        tone="primary"
        busy={busy || form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
      />

      <QuickAddExpenseCategoryModal
        open={categoryModalOpen}
        inertiaOnly={["categories", "expenseItems", "flash"]}
        onClose={() => setCategoryModalOpen(false)}
        onCreated={(id) => {
          setCategoryModalOpen(false);
          onCategoryChange(String(id));
          toast.push({ tone: "success", title: t("expenseCategoryAdded") });
        }}
      />
      <QuickAddExpenseItemModal
        open={itemModalOpen}
        categoryId={form.data.category_id}
        categoryName={selectedCategoryName}
        inertiaOnly={["expenseItems", "flash"]}
        onClose={() => setItemModalOpen(false)}
        onCreated={(id, nextItems) => {
          setItemModalOpen(false);
          const created = (nextItems ?? page.props.expenseItems ?? itemList).find((item) => Number(item.id) === Number(id));
          addCatalogItem(created ?? { id, name: "", category_id: Number(form.data.category_id) });
          toast.push({ tone: "success", title: t("expenseItemAdded") });
        }}
      />
      <QuickAddHallModal
        open={hallModalOpen}
        inertiaOnly={["halls", "flash"]}
        onClose={() => setHallModalOpen(false)}
        onCreated={(id) => {
          setHallModalOpen(false);
          form.setData("hall_ref", String(id));
          toast.push({ tone: "success", title: t("productionHallAdded") });
        }}
      />
      <QuickAddPersonModal
        open={personModalOpen}
        endpoint="/people/expenses/person"
        title={t("addPayee")}
        description={t("expensePayeeHelp")}
        showRole
        defaultRole="raw_supplier"
        inertiaOnly={["people", "flash"]}
        onClose={() => setPersonModalOpen(false)}
        onCreated={(id) => {
          setPersonModalOpen(false);
          form.setData("person_id", String(id));
          toast.push({ tone: "success", title: t("personAdded") });
        }}
      />
    </>
  );
}
