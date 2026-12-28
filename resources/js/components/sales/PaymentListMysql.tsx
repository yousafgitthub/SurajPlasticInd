import { Link, router } from "@inertiajs/react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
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
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";
import { paymentMethodLabel } from "@/lib/systemMessages";
import type { PaymentPaginator, PaymentRow, SalesPersonOption } from "./salesMysqlTypes";

type Props = {
  payments: PaymentPaginator;
  summaries: { postedCount: number; postedIn: number; postedOut: number };
  filters: Record<string, string | undefined>;
  people: SalesPersonOption[];
};

export function PaymentListMysql({ payments, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/sales/payments", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PaymentRow>[] = [
    {
      id: "number",
      header: t("document"),
      cell: (row) => (
        <Link href={`/sales/payments/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.payment_date) },
    { id: "person", header: t("person"), cell: (row) => row.person?.name ?? "—" },
    { id: "dir", header: t("direction"), cell: (row) => (row.direction === "in" ? t("moneyReceived") : t("moneyPaid")) },
    { id: "amount", header: t("amount"), align: "right", cell: (row) => formatPkr(row.amount) },
    { id: "method", header: t("method"), cell: (row) => paymentMethodLabel(row.method) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title={t("payments")}
      description={t("paymentsHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("sales") },
        { label: t("payments") },
      ]}
      exportPayload={{
        fileName: "payments",
        title: t("payments"),
        headers: [t("document"), t("date"), t("person"), t("direction"), t("amount"), t("method"), t("status")],
        rows: payments.data.map((row) => [
          row.number,
          row.payment_date,
          row.person?.name ?? "—",
          row.direction === "in" ? t("moneyReceived") : t("moneyPaid"),
          row.amount,
          paymentMethodLabel(row.method),
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/sales/payments/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newPayment")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedDocuments")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedReceipts")} value={formatPkr(summaries.postedIn)} tone="emerald" />
          <SummaryCard label={t("confirmedPayments")} value={formatPkr(summaries.postedOut)} />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/payments")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchPaymentDocs")}
            aria-label={t("searchPayments")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label={t("person")}
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allPeople")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("direction")}
            value={filters.direction ?? "all"}
            onChange={(event) => applyFilters({ direction: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("all")}</option>
            <option value="in">{t("moneyReceived")}</option>
            <option value="out">{t("moneyPaid")}</option>
          </FilterSelect>
          <FilterSelect
            label={t("status")}
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="draft">{t("draft")}</option>
            <option value="posted">{t("confirmed")}</option>
            <option value="cancelled">{t("cancelled")}</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={
        <Pagination
          page={payments.current_page}
          pageSize={payments.per_page}
          total={payments.total}
          onPageChange={(page) =>
            router.get("/sales/payments", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={payments.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noPayments")}
        emptyDescription={t("noPaymentsHelp")}
        emptyAction={
          <PrimaryButton href="/sales/payments/new" size="sm">
            {t("newPayment")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
