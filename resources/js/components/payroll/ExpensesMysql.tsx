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

type ExpenseRow = {
  id: number;
  number: string;
  date: string;
  category_id: number;
  category: string;
  hall_ref: string;
  hall: string;
  amount: number;
  payment_method: string;
  payment_status: string;
  description: string;
  status: string;
};

type Option = { id: number | string; name: string };

type Props = {
  expenses: LaravelPaginator<ExpenseRow>;
  summaries: { postedCount: number; postedAmount: number };
  filters: Record<string, string | undefined>;
  categories: Option[];
  halls: Option[];
};

export function ExpensesMysql({ expenses, summaries, filters, categories, halls }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const page = usePage<{ errors?: Record<string, string> }>();
  const formError = page.props.errors?.form;
  const [confirmPost, setConfirmPost] = useState(false);
  const [pendingCancel, setPendingCancel] = useState<ExpenseRow | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [hallModalOpen, setHallModalOpen] = useState(false);

  const form = useForm({
    expense_date: todayIsoDate(),
    category_id: categories[0] ? String(categories[0].id) : "",
    hall_ref: halls[0] ? String(halls[0].id) : "general",
    amount: "",
    payment_method: "cash",
    payment_status: "paid",
    description: "",
    attachment_name: "",
    post: false,
  });

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/expenses", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      amount: parseNumericInput(data.amount) || 0,
      post,
    }));
    form.post("/people/expenses", {
      onSuccess: () => {
        form.reset("amount", "description", "attachment_name", "post");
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
      { id: "hall", header: "Hall", cell: (row) => row.hall },
      { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
      { id: "method", header: "Method", cell: (row) => row.payment_method },
      { id: "pay", header: "Payment", cell: (row) => <StatusBadge status={row.payment_status as "paid" | "unpaid"} /> },
      { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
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
      description="Hall-wise factory costs stored in MySQL. General stays General unless you pick a production hall. Posted expenses write one finance-log row."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Finance" }, { label: "Expenses" }]}
      summaries={
        <>
          <SummaryCard label="Posted expenses" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted total" value={formatRs(summaries.postedAmount)} tone="danger" />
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
        <FormField
          id="ex-amt"
          label="Amount PKR"
          type="text"
          inputMode="decimal"
          required
          value={form.data.amount}
          onChange={(event) => form.setData("amount", event.target.value)}
        />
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
        <Field label="Payment status" htmlFor="ex-pay">
          <Select
            id="ex-pay"
            value={form.data.payment_status}
            onChange={(event) => form.setData("payment_status", event.target.value)}
          >
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
          </Select>
        </Field>
        <FormField
          id="ex-attach"
          label="Attachment name"
          value={form.data.attachment_name}
          onChange={(event) => form.setData("attachment_name", event.target.value)}
          placeholder="Optional filename / receipt ref"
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
    </ListingPage>
  );
}
