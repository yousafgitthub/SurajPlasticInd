import { useState } from "react";
import { Link, router } from "@inertiajs/react";
import { Plus, Printer } from "lucide-react";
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
import { formatDisplayDate, formatKg, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels"; 
import type { InvoicePaginator, InvoiceRow, SalesInvoiceReceipt, SalesPersonOption } from "./salesMysqlTypes";
import { InvoiceReceiptPrintDialog } from "./InvoiceReceiptPrintDialog";

type Props = {
  invoices: InvoicePaginator;
  summaries: {
    postedCount: number;
    postedKg: number;
    postedAmount: number;
    postedOutstanding: number;
    bagKg?: number;
    danaKg?: number;
    bagAmount?: number;
    danaAmount?: number;
  };
  filters: Record<string, string | undefined>;
  people: SalesPersonOption[];
};

export function InvoiceListMysql({ invoices, summaries, filters, people }: Props) {
  const [printReceipt, setPrintReceipt] = useState<SalesInvoiceReceipt | null>(null);
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/sales/invoices", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<InvoiceRow>[] = [
    {
      id: "number",
      header: t("invoice"),
      cell: (row) => (
        <Link href={`/sales/invoices/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.invoice_date) },
    { id: "person", header: t("customer"), cell: (row) => row.person?.name ?? "—" },
    {
      id: "types",
      header: t("products"),
      cell: (row) => {
        const types = row.productTypes ?? [];
        if (types.length === 0) return "—";
        if (types.includes("bag") && types.includes("dana")) return t("bagsPlusDana");
        return types[0] === "dana" ? t("dana") : t("finishedBags");
      },
    },
    { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "amount", header: t("total"), align: "right", cell: (row) => formatPkr(row.total_amount) },
    { id: "out", header: t("stillToReceive"), align: "right", cell: (row) => formatPkr(row.outstanding_amount) },
    {
      id: "pay",
      header: t("payment"),
      cell: (row) => <StatusBadge status={row.payment_status} label={row.payment_label ?? row.payment_status} />,
    },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
    {
      id: "actions",
      header: t("actions"),
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <OutlineButton
            type="button"
            size="sm"
            title={t("printReceipt")}
            aria-label={`${t("printReceipt")} ${row.number}`}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setPrintReceipt(row.receipt);
            }}
          >
            <Printer className="h-4 w-4" aria-hidden />
            <span className="sr-only">{t("printReceipt")}</span>
            <span className="hidden sm:inline">{t("printReceipt")}</span>
          </OutlineButton>
          <Link href={`/sales/invoices/${row.id}`} className="text-sm font-medium text-brand-emerald hover:underline">
            {t("view")}
          </Link>
        </div>
      ),
    },
  ];

  return (
    <>
    <ListingPage
      title={t("salesInvoices")}
      description={t("salesInvoicesHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("sales") },
        { label: t("invoices") },
      ]}
      exportPayload={{
        fileName: "sales-invoices",
        title: t("salesInvoices"),
        headers: [t("invoice"), t("date"), t("customer"), t("kg"), t("total"), t("stillToReceive"), t("payment"), t("status")],
        rows: invoices.data.map((row) => [
          row.number,
          row.invoice_date,
          row.person?.name ?? "—",
          row.total_kg,
          row.total_amount,
          row.outstanding_amount,
          statusLabel(row.payment_status, row.payment_label ?? row.payment_status),
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/sales/invoices/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newInvoice")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedInvoices")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("finishedBagsSales")} value={formatPkr(summaries.bagAmount ?? 0)} tone="blue" hint={`${formatKg(summaries.bagKg ?? 0)} ${t("kg")}`} />
          <SummaryCard label={t("danaSales")} value={formatPkr(summaries.danaAmount ?? 0)} tone="warning" hint={`${formatKg(summaries.danaKg ?? 0)} ${t("kg")}`} />
          <SummaryCard label={t("totalSales")} value={formatPkr(summaries.postedAmount)} tone="emerald" />
          <SummaryCard label={t("stillToReceive")} value={formatPkr(summaries.postedOutstanding)} tone="danger" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/invoices")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchInvoiceOrCustomer")}
            aria-label={t("searchInvoices")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label={t("customer")}
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allCustomers")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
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
          <FilterSelect
            label={t("productType")}
            value={filters.product_type ?? "all"}
            onChange={(event) =>
              applyFilters({ product_type: event.target.value === "all" ? "" : event.target.value })
            }
          >
            <option value="all">{t("allSales")}</option>
            <option value="bag">{t("finishedBags")}</option>
            <option value="dana">{t("dana")}</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={
        <Pagination
          page={invoices.current_page}
          pageSize={invoices.per_page}
          total={invoices.total}
          onPageChange={(page) =>
            router.get("/sales/invoices", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={invoices.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noSalesInvoices")}
        emptyDescription={t("noSalesInvoicesHelp")}
        emptyAction={
          <PrimaryButton href="/sales/invoices/new" size="sm">
            {t("newInvoice")}
          </PrimaryButton>
        }
      />
    </ListingPage>
    <InvoiceReceiptPrintDialog
      open={printReceipt !== null}
      receipt={printReceipt}
      onClose={() => setPrintReceipt(null)}
    />
    </>
  );
}
