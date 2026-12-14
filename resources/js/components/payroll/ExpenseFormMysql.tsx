import { useForm, usePage } from "@inertiajs/react";
import { useMemo, useState } from "react";
import { FormPage } from "@/components/patterns/FormPage";
import { QuickAddExpenseCategoryModal } from "@/components/masters/QuickAddExpenseCategoryModal";
import { QuickAddExpenseItemModal } from "@/components/masters/QuickAddExpenseItemModal";
import { QuickAddHallModal } from "@/components/masters/QuickAddHallModal";
import { QuickAddPersonModal } from "@/components/masters/QuickAddPersonModal";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SearchableSelect,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { parseNumericInput } from "@/lib/numericInput";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";

type Option = { id: number | string; name: string };
type ExpenseItemOption = { id: number | string; name: string; category_id: number };

type Props = {
  categories: Option[];
  expenseItems?: ExpenseItemOption[];
  halls: Option[];
  people?: Option[];
};

export function ExpenseFormMysql({ categories, expenseItems = [], halls, people = [] }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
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
    form.errors.form ??
    page.props.errors?.form ??
    form.errors.paid_amount ??
    form.errors.expense_item_id;

  const totalAmount = parseNumericInput(form.data.amount);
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
  const itemOptionsForCategory = useMemo(() => {
    if (!form.data.category_id) return [] as { value: string; label: string }[];
    const categoryId = Number(form.data.category_id);
    return itemList
      .filter((item) => Number(item.category_id) === categoryId)
      .map((item) => ({ value: String(item.id), label: item.name }));
  }, [itemList, form.data.category_id]);
  const hallOptions = useMemo(
    () => hallList.map((item) => ({ value: String(item.id), label: item.name })),
    [hallList],
  );
  const peopleOptions = useMemo(
    () => [
      { value: "", label: "No person" },
      ...peopleList.map((item) => ({ value: String(item.id), label: item.name })),
    ],
    [peopleList],
  );

  const onCategoryChange = (value: string) => {
    form.setData("category_id", value);
    form.setData("expense_item_id", "");
  };

  const submit = (post: boolean) => {
    const total = parseNumericInput(form.data.amount) || 0;
    const paid = form.data.paid_amount === "" ? total : parseNumericInput(form.data.paid_amount);
    if (paid - total > 0.01) {
      toast.push({ tone: "danger", title: "Paid amount cannot be more than the expense total." });
      return;
    }
    form.transform((data) => ({
      ...data,
      amount: total,
      paid_amount: paid,
      person_id: data.person_id || null,
      expense_item_id: data.expense_item_id || null,
      post,
    }));
    form.post("/people/expenses", {
      onSuccess: () => toast.push({ tone: "success", title: post ? "Expense posted" : "Draft saved" }),
      onError: () => toast.push({ tone: "danger", title: "Could not save expense" }),
    });
  };

  return (
    <>
      <FormPage
        title="Add expense"
        description="Unpaid balances are not added to Khata. Fully paid expenses count toward daily closing cash."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "People & Finance" },
          { label: "Expenses", href: "/people/expenses" },
          { label: "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          <>
            <OutlineButton href="/people/expenses">Cancel</OutlineButton>
            <SecondaryButton type="button" processing={busy || form.processing} onClick={() => submit(false)}>
              Save draft
            </SecondaryButton>
            <PrimaryButton
              type="button"
              processing={busy || form.processing}
              onClick={() => setConfirmPost(true)}
            >
              Save expense
            </PrimaryButton>
          </>
        }
      >
        <FormSection title="Expense information">
          <FormField
            id="ex-date"
            label="Date"
            type="date"
            required
            value={form.data.expense_date}
            error={form.errors.expense_date}
            onChange={(event) => form.setData("expense_date", event.target.value)}
          />
          <div className="sm:col-span-2">
            <Field label="Category" htmlFor="ex-cat" required error={form.errors.category_id}>
              <SearchableSelect
                id="ex-cat"
                value={form.data.category_id}
                onChange={onCategoryChange}
                options={categoryOptions}
                placeholder="Select category"
                emptyTitle="No categories"
                addOption={{ label: "Add expense category", onClick: () => setCategoryModalOpen(true) }}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Expense Item" htmlFor="ex-item" error={form.errors.expense_item_id}>
              <SearchableSelect
                id="ex-item"
                value={form.data.expense_item_id}
                onChange={(value) => form.setData("expense_item_id", value)}
                options={itemOptionsForCategory}
                placeholder={
                  form.data.category_id ? "Select expense item (optional)" : "Select a category first"
                }
                emptyTitle={
                  form.data.category_id
                    ? `No items for ${selectedCategoryName ?? "this category"}`
                    : "Select a category first"
                }
                disabled={!form.data.category_id}
                addOption={
                  form.data.category_id
                    ? { label: "Add expense item", onClick: () => setItemModalOpen(true) }
                    : undefined
                }
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Description" htmlFor="ex-desc" error={form.errors.description}>
              <Textarea
                id="ex-desc"
                value={form.data.description}
                onChange={(event) => form.setData("description", event.target.value)}
                placeholder="What was this expense for?"
              />
            </Field>
          </div>
          <Field label="Hall" htmlFor="ex-hall" required error={form.errors.hall_ref}>
            <SearchableSelect
              id="ex-hall"
              value={form.data.hall_ref}
              onChange={(value) => form.setData("hall_ref", value)}
              options={hallOptions}
              placeholder="Select hall"
              addOption={{ label: "Add production hall", onClick: () => setHallModalOpen(true) }}
            />
          </Field>
          <Field label="Payee / person" htmlFor="ex-person" error={form.errors.person_id}>
            <SearchableSelect
              id="ex-person"
              value={form.data.person_id}
              onChange={(value) => form.setData("person_id", value)}
              options={peopleOptions}
              placeholder="Optional payee"
              addOption={{ label: "Add person", onClick: () => setPersonModalOpen(true) }}
            />
          </Field>
          <FormField
            id="ex-attach"
            label="Receipt / reference"
            value={form.data.attachment_name}
            error={form.errors.attachment_name}
            onChange={(event) => form.setData("attachment_name", event.target.value)}
            placeholder="Optional receipt number or filename"
          />
        </FormSection>

        <FormSection title="Amount and payment">
          <FormField
            id="ex-amt"
            label="Total amount PKR"
            type="text"
            inputMode="decimal"
            required
            value={form.data.amount}
            error={form.errors.amount}
            onChange={(event) => {
              const next = event.target.value;
              const syncPaid =
                form.data.paid_amount === "" || form.data.paid_amount === form.data.amount;
              form.setData("amount", next);
              if (syncPaid) {
                form.setData("paid_amount", next);
              }
            }}
          />
          <FormField
            id="ex-paid"
            label="Paid amount PKR"
            type="text"
            inputMode="decimal"
            value={form.data.paid_amount}
            error={form.errors.paid_amount}
            onChange={(event) => form.setData("paid_amount", event.target.value)}
            hint="Leave blank to record as fully paid"
          />
          <Field label="Remaining" htmlFor="ex-remain">
            <p id="ex-remain" className="flex h-10 items-center font-semibold tabular-nums">
              {formatRs(remainingAmount)}
            </p>
          </Field>
          <Field label="Payment method" htmlFor="ex-method" error={form.errors.payment_method}>
            <Select
              id="ex-method"
              value={form.data.payment_method}
              onChange={(event) => form.setData("payment_method", event.target.value)}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">Other</option>
            </Select>
          </Field>
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this expense?"
        description="Writes one finance-log entry in MySQL. Hall stays a single allocation."
        confirmLabel="Post expense"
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
          form.setData("category_id", String(id));
          form.setData("expense_item_id", "");
          toast.push({ tone: "success", title: "Expense category added" });
        }}
      />
      <QuickAddExpenseItemModal
        open={itemModalOpen}
        categoryId={form.data.category_id}
        categoryName={selectedCategoryName}
        inertiaOnly={["expenseItems", "flash"]}
        onClose={() => setItemModalOpen(false)}
        onCreated={(id) => {
          setItemModalOpen(false);
          form.setData("expense_item_id", String(id));
          toast.push({ tone: "success", title: "Expense item added" });
        }}
      />
      <QuickAddHallModal
        open={hallModalOpen}
        inertiaOnly={["halls", "flash"]}
        onClose={() => setHallModalOpen(false)}
        onCreated={(id) => {
          setHallModalOpen(false);
          form.setData("hall_ref", String(id));
          toast.push({ tone: "success", title: "Production hall added" });
        }}
      />
      <QuickAddPersonModal
        open={personModalOpen}
        endpoint="/people/expenses/person"
        title="Add payee"
        description="Creates a person you can attach to this expense. This does not create a Khata balance."
        showRole
        defaultRole="raw_supplier"
        inertiaOnly={["people", "flash"]}
        onClose={() => setPersonModalOpen(false)}
        onCreated={(id) => {
          setPersonModalOpen(false);
          form.setData("person_id", String(id));
          toast.push({ tone: "success", title: "Person added" });
        }}
      />
    </>
  );
}
