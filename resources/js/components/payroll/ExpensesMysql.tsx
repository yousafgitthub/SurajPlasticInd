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
  statusLabel,
  SummaryCard,
  useToast,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatRs } from "@/lib/format";
import { t } from "@/lib/labels"; 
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

  const showItemColumn = expenses.data.some((row: ExpenseRow) => Boolean(row.expense_item?.trim()));
  const showDescriptionColumn = expenses.data.some((row: ExpenseRow) => Boolean(row.description?.trim()));

  const columns: Column<ExpenseRow>[] = useMemo(
    () => [
      { id: "date", header: t("date"), className: "is-nowrap", cell: (row) => formatDisplayDate(row.date) },
      { id: "number", header: t("reference"), className: "is-nowrap", cell: (row) => <span className="font-semibold">{row.number}</span> },
      { id: "category", header: t("category"), cell: (row) => row.category },
      ...(showItemColumn
        ? [{ id: "item", header: t("item"), cell: (row: ExpenseRow) => row.expense_item || "—" } satisfies Column<ExpenseRow>]
        : []),
      ...(showDescriptionColumn
        ? [
            {
              id: "desc",
              header: t("description"),
              cell: (row: ExpenseRow) => (
                <span className="line-clamp-2 max-w-[16rem] text-sm text-[var(--color-text-muted)]">
                  {row.description || "—"}
                </span>
              ),
            } satisfies Column<ExpenseRow>,
          ]
        : []),
      { id: "hall", header: t("hall"), cell: (row) => row.hall || "—" },
      { id: "person", header: t("payee"), cell: (row) => row.person || "—" },
      { id: "amount", header: t("total"), align: "right", className: "is-nowrap", cell: (row) => formatRs(row.amount) },
      { id: "paid", header: t("paid"), align: "right", className: "is-nowrap", cell: (row) => formatRs(row.paid_amount) },
      { id: "remain", header: t("stillToPay"), align: "right", className: "is-nowrap", cell: (row) => formatRs(row.remaining_amount) },
      { id: "pay", header: t("payment"), cell: (row) => <StatusBadge status={row.payment_status} /> },
      { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status} /> },
      {
        id: "actions",
        header: t("actions"),
        cell: (row) =>
          row.status !== "cancelled" ? (
            <OutlineButton type="button" size="sm" onClick={() => setPendingCancel(row)}>
              {t("cancel")}
            </OutlineButton>
          ) : (
            <span className="text-sm text-brand-muted">—</span>
          ),
      },
    ],
    [showItemColumn, showDescriptionColumn],
  );

  return (
    <ListingPage
      className="expenses-page"
      title={t("expenses")}
      description={t("expensesHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("peopleAndFinance") }, { label: t("expenses") }]}
      exportPayload={{
        fileName: "expenses",
        title: t("expenses"),
        headers: [t("expense"), t("date"), t("category"), t("item"), t("payee"), t("hall"), t("total"), t("paid"), t("stillToPay"), t("payment"), t("status")],
        rows: expenses.data.map((row) => [
          row.number,
          row.date,
          row.category,
          row.expense_item || "—",
          row.person || "—",
          row.hall || "—",
          row.amount,
          row.paid_amount,
          row.remaining_amount,
          row.payment_status,
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/people/expenses/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("addExpenseCta")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedExpenses")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedTotal")} value={formatRs(summaries.postedAmount)} tone="danger" />
          <SummaryCard label={t("paid")} value={formatRs(summaries.postedPaidAmount ?? 0)} tone="emerald" />
          <SummaryCard label={t("stillToPay")} value={formatRs(summaries.postedOutstandingAmount ?? 0)} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton type="button" size="sm" onClick={clearFilters}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            onSubmit={(value) => applyFilters({ q: value })}
            placeholder={t("searchReference")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(range) => applyFilters({ from: range.from, to: range.to })}
          />
          <FilterSelect
            label={t("category")}
            value={filters.category_id ?? ""}
            onChange={(event) =>
              applyFilters({ category_id: event.target.value, expense_item_id: "" })
            }
          >
            <option value="">{t("allCategories")}</option>
            {categories.map((category) => (
              <option key={String(category.id)} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("expenseItem")}
            value={filters.expense_item_id ?? ""}
            onChange={(event) => applyFilters({ expense_item_id: event.target.value })}
          >
            <option value="">{t("allItems")}</option>
            {filterItemOptions.map((item) => (
              <option key={String(item.id)} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("hall")}
            value={filters.hall_ref ?? ""}
            onChange={(event) => applyFilters({ hall_ref: event.target.value })}
          >
            <option value="">{t("allHalls")}</option>
            {halls.map((hall) => (
              <option key={String(hall.id)} value={String(hall.id)}>
                {hall.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("paymentStatus")}
            value={filters.payment_status ?? ""}
            onChange={(event) => applyFilters({ payment_status: event.target.value })}
          >
            <option value="">{t("all")}</option>
            <option value="paid">{t("paid")}</option>
            <option value="partial">{t("partPaid")}</option>
            <option value="unpaid">{t("unpaid")}</option>
          </FilterSelect>
          <FilterSelect
            label={t("payee")}
            value={filters.person_id ?? ""}
            onChange={(event) => applyFilters({ person_id: event.target.value })}
          >
            <option value="">{t("allPeople")}</option>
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
        emptyTitle={t("noExpenses")}
        emptyDescription={t("expensesEmptyHelp")}
      />

      <ConfirmationDialog
        open={pendingCancel !== null}
        title={t("cancelThisExpense")}
        description={
          pendingCancel
            ? `${pendingCancel.number} · ${formatRs(pendingCancel.amount)}. ${t("expenseCancelHelp")}`
            : t("expenseCancelHelp")
        }
        cancelLabel={t("keepExpense")}
        confirmLabel={t("cancelExpense")}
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
              onSuccess: () => toast.push({ tone: "success", title: t("expenseCancelled") }),
              onError: () => toast.push({ tone: "danger", title: t("couldNotCancelExpense") }),
              onFinish: () => setPendingCancel(null),
            },
          );
        }}
      />
    </ListingPage>
  );
}
