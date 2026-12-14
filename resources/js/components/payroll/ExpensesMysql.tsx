import { router } from "@inertiajs/react";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DateRangeFilter,
  FilterBar,
  FilterSelect,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  SummaryCard,
  useToast,
  type Column,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type ExpenseRow = {
  id: number;
  number: string;
  date: string;
  category_id: number;
  category: string;
  expense_item_id?: number | null;
  expense_item?: string | null;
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
type ExpenseItemOption = { id: number | string; name: string; category_id: number };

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
  expenseItems?: ExpenseItemOption[];
  halls: Option[];
  people?: Option[];
};

function hasActiveFilters(filters: Record<string, string | undefined>): boolean {
  return Boolean(
    filters.q ||
      filters.from ||
      filters.to ||
      filters.category_id ||
      filters.expense_item_id ||
      filters.hall_ref ||
      filters.payment_status ||
      filters.person_id,
  );
}

export function ExpensesMysql({
  expenses,
  summaries,
  filters,
  categories,
  expenseItems = [],
  halls,
  people = [],
}: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [pendingCancel, setPendingCancel] = useState<ExpenseRow | null>(null);

  const filterItemOptions = useMemo(() => {
    if (!filters.category_id) {
      return expenseItems;
    }
    const categoryId = Number(filters.category_id);
    return expenseItems.filter((item) => Number(item.category_id) === categoryId);
  }, [expenseItems, filters.category_id]);

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/expenses", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const clearFilters = () => {
    router.get("/people/expenses", { page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<ExpenseRow>[] = useMemo(
    () => [
      { id: "date", header: "Date", cell: (row) => row.date },
      { id: "number", header: "Reference", cell: (row) => <span className="font-semibold">{row.number}</span> },
      { id: "category", header: "Category", cell: (row) => row.category },
      { id: "item", header: "Item", cell: (row) => row.expense_item || "—" },
      {
        id: "desc",
        header: "Description",
        cell: (row) => (
          <span className="line-clamp-2 max-w-[16rem] text-sm text-[var(--color-text-muted)]">
            {row.description || "—"}
          </span>
        ),
      },
      { id: "hall", header: "Hall", cell: (row) => row.hall || "—" },
      { id: "person", header: "Payee", cell: (row) => row.person || "—" },
      { id: "amount", header: "Total", align: "right", cell: (row) => formatRs(row.amount) },
      { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paid_amount) },
      { id: "remain", header: "Remaining", align: "right", cell: (row) => formatRs(row.remaining_amount) },
      { id: "pay", header: "Payment", cell: (row) => <StatusBadge status={row.payment_status} /> },
      { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
      {
        id: "actions",
        header: "Actions",
        cell: (row) =>
          row.status !== "cancelled" ? (
            <OutlineButton type="button" size="sm" onClick={() => setPendingCancel(row)}>
              Cancel
            </OutlineButton>
          ) : (
            <span className="text-sm text-brand-muted">—</span>
          ),
      },
    ],
    [],
  );

  return (
    <ListingPage
      className="expenses-page"
      title="Expenses"
      description="Manage factory expenses and payments."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Finance" }, { label: "Expenses" }]}
      actions={
        <PrimaryButton href="/people/expenses/new">
          <Plus className="h-4 w-4" aria-hidden />
          Add Expense
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted expenses" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted total" value={formatRs(summaries.postedAmount)} tone="danger" />
          <SummaryCard label="Paid" value={formatRs(summaries.postedPaidAmount ?? 0)} tone="emerald" />
          <SummaryCard label="Remaining" value={formatRs(summaries.postedOutstandingAmount ?? 0)} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            hasActiveFilters(filters) ? (
              <OutlineButton type="button" size="sm" onClick={clearFilters}>
                Clear filters
              </OutlineButton>
            ) : null
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            onSubmit={(value) => applyFilters({ q: value })}
            placeholder="Search reference or description"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(range) => applyFilters({ from: range.from, to: range.to })}
          />
          <FilterSelect
            label="Category"
            value={filters.category_id ?? ""}
            onChange={(event) =>
              applyFilters({ category_id: event.target.value, expense_item_id: "" })
            }
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={String(category.id)} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Expense item"
            value={filters.expense_item_id ?? ""}
            onChange={(event) => applyFilters({ expense_item_id: event.target.value })}
          >
            <option value="">All items</option>
            {filterItemOptions.map((item) => (
              <option key={String(item.id)} value={String(item.id)}>
                {item.name}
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
            label="Payment status"
            value={filters.payment_status ?? ""}
            onChange={(event) => applyFilters({ payment_status: event.target.value })}
          >
            <option value="">All</option>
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
      footer={
        <Pagination
          page={expenses.current_page}
          pageSize={expenses.per_page}
          total={expenses.total}
          onPageChange={(pageNumber) =>
            router.get("/people/expenses", { ...filters, page: String(pageNumber) }, { preserveState: true, replace: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={expenses.data}
        rowKey={(row) => row.id}
        emptyTitle="No expenses found"
        emptyDescription="Add an expense to record electricity, gas, repair, kitchen, or other factory costs."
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
          const query = new URLSearchParams();
          Object.entries(filters).forEach(([key, value]) => {
            if (value) {
              query.set(key, value);
            }
          });
          const suffix = query.toString() ? `?${query.toString()}` : "";
          router.post(
            `/people/expenses/${pendingCancel.id}/cancel${suffix}`,
            {},
            {
              preserveScroll: true,
              onSuccess: () => toast.push({ tone: "success", title: "Expense cancelled" }),
              onError: () => toast.push({ tone: "danger", title: "Could not cancel expense" }),
              onFinish: () => setPendingCancel(null),
            },
          );
        }}
      />
    </ListingPage>
  );
}
