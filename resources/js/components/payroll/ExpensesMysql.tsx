import { router, useForm, usePage } from "@inertiajs/react";
import { useMemo, useState } from "react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DateRangeFilter,
  Field,
  FilterBar,
  FilterSelect,
  FormField,
  FormSection,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  SearchInput,
  Select,
  SelectWithAdd,
  StatusBadge,
  SummaryCard,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { parseNumericInput } from "@/lib/numericInput";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";
import { QuickAddExpenseCategoryModal } from "@/components/masters/QuickAddExpenseCategoryModal";
import { QuickAddHallModal } from "@/components/masters/QuickAddHallModal";
import { QuickAddPersonModal } from "@/components/masters/QuickAddPersonModal";

type ExpenseRow = {
  id: number;
  number: string;
  date: string;
  category_id: number;
  category: string;
  person_id: number | null;
  person: string | null;
  hall_ref: string;
  hall: string;
  amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_method: string;
  payment_status: string;
  description: string;
  attachment_name?: string;
  status: string;
};

type Option = { id: number | string; name: string };

type Props = {
  expenses: LaravelPaginator<ExpenseRow>;
  summaries: {
    postedCount: number;
    postedAmount: number;
    postedPaidAmount?: number;
    postedOutstandingAmount?: number;
  };
  filters: Record<string, string | undefined>;
  categories: Option[];
  halls: Option[];
  people?: Option[];
};

export function ExpensesMysql({ expenses, summaries, filters, categories, halls, people = [] }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const page = usePage<{ errors?: Record<string, string> }>();
  const formError = page.props.errors?.form ?? page.props.errors?.paid_amount;
  const [confirmPost, setConfirmPost] = useState(false);
  const [pendingCancel, setPendingCancel] = useState<ExpenseRow | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [hallModalOpen, setHallModalOpen] = useState(false);
  const [personModalOpen, setPersonModalOpen] = useState(false);

  const form = useForm({
    expense_date: todayIsoDate(),
    category_id: categories[0] ? String(categories[0].id) : "",
    person_id: "",
    hall_ref: halls[0] ? String(halls[0].id) : "general",
    amount: "",
    paid_amount: "",
    payment_method: "cash",
    description: "",
    attachment_name: "",
    post: false,
  });

  const totalAmount = parseNumericInput(form.data.amount);
  const paidAmount = form.data.paid_amount === "" ? totalAmount : parseNumericInput(form.data.paid_amount);
  const remainingAmount = Math.max(totalAmount - paidAmount, 0);

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/expenses", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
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
      post,
    }));
    form.post("/people/expenses", {
      onSuccess: () => {
        form.reset("amount", "paid_amount", "description", "attachment_name", "person_id", "post");
        form.setData("expense_date", todayIsoDate());
        toast.push({ tone: "success", title: post ? "Expense posted" : "Draft saved" });
      },
      onError: () => toast.push({ tone: "danger", title: "Could not save expense" }),
    });
  };

  const columns: Column<ExpenseRow>[] = useMemo(
    () => [
      { id: "number", header: "Ref", cell: (row) => <span className="font-semibold">{row.number}</span> },
      { id: "date", header: "Date", cell: (row) => row.date },
      { id: "category", header: "Category", cell: (row) => row.category },
      {
        id: "desc",
        header: "Description",
        cell: (row) => (
          <span className="line-clamp-2 max-w-[16rem] text-sm text-[var(--color-text-muted)]">
            {row.description || "—"}
          </span>
        ),
      },
      { id: "person", header: "Payee", cell: (row) => row.person || "—" },
      { id: "amount", header: "Total", align: "right", cell: (row) => formatRs(row.amount) },
      { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paid_amount) },
      { id: "remain", header: "Remaining", align: "right", cell: (row) => formatRs(row.remaining_amount) },
      { id: "pay", header: "Payment", cell: (row) => <StatusBadge status={row.payment_status} /> },
      { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
      {
        id: "actions",
        header: "",
        cell: (row) =>
          row.status !== "cancelled" ? (
            <OutlineButton type="button" size="sm" onClick={() => setPendingCancel(row)}>
              Cancel
            </OutlineButton>
          ) : null,
      },
    ],
    [],
  );

  return (
    <ListingPage
      title="Expenses"
      description="Record factory costs with paid and remaining amounts. Unpaid balances are not added to Khata yet. Daily closing cash includes fully paid expenses only."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Finance" }, { label: "Expenses" }]}
      summaries={
        <>
          <SummaryCard label="Posted expenses" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted total" value={formatRs(summaries.postedAmount)} tone="danger" />
          <SummaryCard label="Paid" value={formatRs(summaries.postedPaidAmount ?? 0)} tone="emerald" />
          <SummaryCard label="Remaining" value={formatRs(summaries.postedOutstandingAmount ?? 0)} tone="warning" />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            onSubmit={(value) => applyFilters({ q: value })}
            placeholder="Search ref or description"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(range) => applyFilters({ from: range.from, to: range.to })}
          />
          <FilterSelect
            label="Category"
            value={filters.category_id ?? ""}
            onChange={(event) => applyFilters({ category_id: event.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={String(category.id)} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Hall"
            value={filters.hall_ref ?? ""}
            onChange={(event) => applyFilters({ hall_ref: event.target.value })}
          >
            <option value="">All halls</option>
            {halls.map((hall) => (
              <option key={String(hall.id)} value={String(hall.id)}>
                {hall.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Payment"
            value={filters.payment_status ?? ""}
            onChange={(event) => applyFilters({ payment_status: event.target.value })}
          >
            <option value="">All payments</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
          </FilterSelect>
          <FilterSelect
            label="Payee"
            value={filters.person_id ?? ""}
            onChange={(event) => applyFilters({ person_id: event.target.value })}
          >
            <option value="">All people</option>
            {people.map((person) => (
              <option key={String(person.id)} value={String(person.id)}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>
      }
    >
      <FormSection title="New expense">
        {formError ? (
          <div className="sm:col-span-2 rounded-card border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#991b1b]">
            {formError}
          </div>
        ) : null}
        <FormField
          id="ex-date"
          label="Date"
          type="date"
          required
          value={form.data.expense_date}
          onChange={(event) => form.setData("expense_date", event.target.value)}
        />
        <Field label="Category" htmlFor="ex-cat" required>
          <SelectWithAdd addLabel="Add expense category" onAdd={() => setCategoryModalOpen(true)}>
            <Select id="ex-cat" value={form.data.category_id} onChange={(event) => form.setData("category_id", event.target.value)}>
              {categories.length === 0 ? <option value="">No categories</option> : null}
              {categories.map((category) => (
                <option key={String(category.id)} value={String(category.id)}>
                  {category.name}
                </option>
              ))}
            </Select>
          </SelectWithAdd>
        </Field>
        <Field label="Hall allocation" htmlFor="ex-hall" required>
          <SelectWithAdd addLabel="Add production hall" onAdd={() => setHallModalOpen(true)}>
            <Select id="ex-hall" value={form.data.hall_ref} onChange={(event) => form.setData("hall_ref", event.target.value)}>
              {halls.map((hall) => (
                <option key={String(hall.id)} value={String(hall.id)}>
                  {hall.name}
                </option>
              ))}
            </Select>
          </SelectWithAdd>
        </Field>
        <Field label="Payee" htmlFor="ex-person">
          <SelectWithAdd addLabel="Add person" onAdd={() => setPersonModalOpen(true)}>
            <Select id="ex-person" value={form.data.person_id} onChange={(event) => form.setData("person_id", event.target.value)}>
              <option value="">No person</option>
              {people.map((person) => (
                <option key={String(person.id)} value={String(person.id)}>
                  {person.name}
                </option>
              ))}
            </Select>
          </SelectWithAdd>
        </Field>
        <FormField
          id="ex-amt"
          label="Total amount PKR"
          type="text"
          inputMode="decimal"
          required
          value={form.data.amount}
          onChange={(event) => {
            const next = event.target.value;
            const paid =
              form.data.paid_amount === "" || form.data.paid_amount === form.data.amount ? next : form.data.paid_amount;
            form.setData({
              ...form.data,
              amount: next,
              paid_amount: paid,
            });
          }}
        />
        <FormField
          id="ex-paid"
          label="Paid amount PKR"
          type="text"
          inputMode="decimal"
          value={form.data.paid_amount}
          onChange={(event) => form.setData("paid_amount", event.target.value)}
          hint="Leave blank to record as fully paid"
        />
        <Field label="Remaining" htmlFor="ex-remain">
          <p id="ex-remain" className="flex h-10 items-center font-semibold tabular-nums">
            {formatRs(remainingAmount)}
          </p>
        </Field>
        <Field label="Payment method" htmlFor="ex-method">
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
        <FormField
          id="ex-attach"
          label="Receipt / reference"
          value={form.data.attachment_name}
          onChange={(event) => form.setData("attachment_name", event.target.value)}
          placeholder="Optional receipt number or filename"
        />
        <div className="sm:col-span-2">
          <Field label="Description" htmlFor="ex-desc">
            <Textarea id="ex-desc" value={form.data.description} onChange={(event) => form.setData("description", event.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2">
          <SecondaryButton type="button" processing={busy || form.processing} onClick={() => submit(false)}>
            Save draft
          </SecondaryButton>
          <PrimaryButton type="button" processing={busy || form.processing} onClick={() => setConfirmPost(true)}>
            Post expense
          </PrimaryButton>
        </div>
      </FormSection>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={expenses.data}
          rowKey={(row) => row.id}
          emptyTitle="No expenses"
          emptyDescription="Record electricity, gas, repair, kitchen, maintenance, or other costs."
        />
        <Pagination
          className="mt-3"
          page={expenses.current_page}
          pageSize={expenses.per_page}
          total={expenses.total}
          onPageChange={(pageNumber) =>
            router.get("/people/expenses", { ...filters, page: String(pageNumber) }, { preserveState: true, replace: true })
          }
        />
      </div>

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
      <ConfirmationDialog
        open={pendingCancel !== null}
        title="Cancel this expense?"
        description="Posted expenses are reversed from the finance log. The row stays for history."
        confirmLabel="Cancel expense"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingCancel(null)}
        onConfirm={() => {
          if (!pendingCancel) return;
          router.post(`/people/expenses/${pendingCancel.id}/cancel`, {}, {
            onSuccess: () => toast.push({ tone: "success", title: "Expense cancelled" }),
            onError: () => toast.push({ tone: "danger", title: "Could not cancel expense" }),
            onFinish: () => setPendingCancel(null),
          });
        }}
      />

      <QuickAddExpenseCategoryModal
        open={categoryModalOpen}
        inertiaOnly={["categories", "flash"]}
        onClose={() => setCategoryModalOpen(false)}
        onCreated={(id) => {
          setCategoryModalOpen(false);
          form.setData("category_id", String(id));
          toast.push({ tone: "success", title: "Expense category added" });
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
    </ListingPage>
  );
}
