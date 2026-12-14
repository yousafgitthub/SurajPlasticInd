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
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatKg, formatPkr } from "@/lib/format";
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
      header: "Invoice",
      cell: (row) => (
        <Link href={`/sales/invoices/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.invoice_date },
    { id: "person", header: "Customer", cell: (row) => row.person?.name ?? "—" },
    {
      id: "types",
      header: "Products",
      cell: (row) => {
        const types = row.productTypes ?? [];
        if (types.length === 0) return "—";
        if (types.includes("bag") && types.includes("dana")) return "Bags + Dana";
        return types[0] === "dana" ? "Dana" : "Finished Bags";
      },
    },
    { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "amount", header: "Total", align: "right", cell: (row) => formatPkr(row.total_amount) },
    { id: "out", header: "Outstanding", align: "right", cell: (row) => formatPkr(row.outstanding_amount) },
    {
      id: "pay",
      header: "Payment",
      cell: (row) => <StatusBadge status={row.payment_status} label={row.payment_label ?? row.payment_status} />,
    },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
    {
      id: "actions",
      header: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <OutlineButton
            type="button"
            size="sm"
            title="Print receipt"
            aria-label={`Print receipt for ${row.number}`}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setPrintReceipt(row.receipt);
            }}
          >
            <Printer className="h-4 w-4" aria-hidden />
            <span className="sr-only">Print receipt</span>
            <span className="hidden sm:inline">Print receipt</span>
          </OutlineButton>
          <Link href={`/sales/invoices/${row.id}`} className="text-sm font-medium text-brand-emerald hover:underline">
            View
          </Link>
        </div>
      ),
    },
  ];

  return (
    <>
    <ListingPage
      title="Sales invoices"
      description="Posted invoices reduce finished bag and/or Dana stock and create customer khata. Initial cash on the invoice is a receipt; later receipts use payment documents."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales" },
        { label: "Invoices" },
      ]}
      actions={
        <PrimaryButton href="/sales/invoices/new">
          <Plus className="h-4 w-4" aria-hidden />
          New invoice
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted invoices" value={String(summaries.postedCount)} />
          <SummaryCard label="Finished bags sales" value={formatPkr(summaries.bagAmount ?? 0)} tone="blue" hint={`${formatKg(summaries.bagKg ?? 0)} KG`} />
          <SummaryCard label="Dana sales" value={formatPkr(summaries.danaAmount ?? 0)} tone="warning" hint={`${formatKg(summaries.danaKg ?? 0)} KG`} />
          <SummaryCard label="Total sales" value={formatPkr(summaries.postedAmount)} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatPkr(summaries.postedOutstanding)} tone="danger" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/invoices")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search invoice or customer..."
            aria-label="Search invoices"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label="Customer"
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All customers</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
          <FilterSelect
            label="Product type"
            value={filters.product_type ?? "all"}
            onChange={(event) =>
              applyFilters({ product_type: event.target.value === "all" ? "" : event.target.value })
            }
          >
            <option value="all">All sales</option>
            <option value="bag">Finished Bags</option>
            <option value="dana">Dana</option>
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
        emptyTitle="No sales invoices yet"
        emptyDescription="Create an invoice for finished bags and/or Dana, then post it to update stock and customer khata."
        emptyAction={
          <PrimaryButton href="/sales/invoices/new" size="sm">
            New invoice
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
