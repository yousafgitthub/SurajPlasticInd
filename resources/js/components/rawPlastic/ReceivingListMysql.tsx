import { useMemo } from "react";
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
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import type { LaravelPaginator, ServerCategory, ServerPerson, ServerReceiptRow } from "./receivingServerTypes";

type Props = {
  receipts: LaravelPaginator<ServerReceiptRow>;
  filters: Record<string, string | undefined>;
  people: ServerPerson[];
  categories: ServerCategory[];
};

export function ReceivingListMysql({ receipts, filters, people, categories }: Props) {
  const rows = useMemo(
    () =>
      receipts.data.map((row) => ({
        id: String(row.id),
        number: row.number,
        date: row.receipt_date,
        personId: String(row.person_id),
        personName: row.person?.name ?? "—",
        totalKg: Number(row.total_kg),
        totalAmount: Number(row.total_amount),
        paidAmount: Number(row.paid_amount),
        outstandingAmount: Number(row.outstanding_amount),
        status: row.status as "draft" | "posted" | "cancelled",
      })),
    [receipts.data],
  );

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/raw-material/receiving", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const posted = rows.filter((r) => r.status === "posted");
  const postedKg = posted.reduce((s, r) => s + r.totalKg, 0);
  const postedOutstanding = posted.reduce((s, r) => s + r.outstandingAmount, 0);

  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: "number",
      header: "Receipt",
      cell: (row) => (
        <Link href={`/raw-material/receiving/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.date },
    {
      id: "person",
      header: "Supplier",
      cell: (row) => (
        <Link href={`/people/khata?person=${row.personId}`} className="hover:underline">
          {row.personName}
        </Link>
      ),
    },
    { id: "totalKg", header: "KG", align: "right", cell: (row) => formatKg(row.totalKg) },
    { id: "totalAmount", header: "Value", align: "right", cell: (row) => formatRs(row.totalAmount) },
    { id: "paidAmount", header: "Paid", align: "right", cell: (row) => formatRs(row.paidAmount) },
    { id: "outstandingAmount", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  return (
    <ListingPage
      title="Plastic Receiving"
      description="Posted receipts update raw plastic stock and supplier khata. Drafts do not move stock."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Raw Material" },
        { label: "Plastic Receiving" },
      ]}
      actions={
        <PrimaryButton href="/raw-material/receiving/new">
          <Plus className="h-4 w-4" aria-hidden />
          New receipt
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted (this page)" value={String(posted.length)} hint="MySQL" />
          <SummaryCard label="Posted KG" value={`${formatKg(postedKg)} KG`} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(postedOutstanding)} tone="danger" />
          <SummaryCard label="Total records" value={String(receipts.total)} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/raw-material/receiving")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search receipt or supplier..."
            aria-label="Search receipts"
          />
          <FilterSelect
            label="Supplier"
            value={filters.person_id ?? "all"}
            onChange={(e) => applyFilters({ person_id: e.target.value === "all" ? "" : e.target.value })}
          >
            <option value="all">All suppliers</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={filters.status ?? "all"}
            onChange={(e) => applyFilters({ status: e.target.value === "all" ? "" : e.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
          <FilterSelect
            label="Material"
            value={filters.category_id ?? "all"}
            onChange={(e) => applyFilters({ category_id: e.target.value === "all" ? "" : e.target.value })}
          >
            <option value="all">All materials</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
        </FilterBar>
      }
      footer={
        <Pagination
          page={receipts.current_page}
          pageSize={receipts.per_page}
          total={receipts.total}
          onPageChange={(page) => router.get("/raw-material/receiving", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyTitle="No plastic receipts"
        emptyDescription="Create a draft receipt, then post it to update stock and Khata."
        emptyAction={
          <PrimaryButton href="/raw-material/receiving/new" size="sm">
            New receipt
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}