import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, FilterSelect, SummaryCard, Pagination, type Column } from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import type { LaravelPaginator } from "./receivingServerTypes";

type LotRow = {
  id: number;
  personName?: string;
  categoryName?: string;
  color: string;
  sortedState: string;
  availableKg: number;
  avgRate: number;
  sourceReceiptId: string;
};

type Props = {
  lots: LaravelPaginator<LotRow>;
  totals: { sortedKg: number; unsortedKg: number };
  filterSorted: string;
};

export function StockPageMysql({ lots, totals, filterSorted }: Props) {
  const columns: Column<LotRow>[] = [
    { id: "material", header: "Material", cell: (row) => `${row.categoryName ?? "—"} · ${row.color}` },
    { id: "state", header: "State", cell: (row) => <span className="capitalize">{row.sortedState}</span> },
    { id: "person", header: "Supplier", cell: (row) => row.personName ?? "—" },
    { id: "receipt", header: "Receipt #", cell: (row) => row.sourceReceiptId },
    { id: "kg", header: "Available KG", align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "rate", header: "Avg rate", align: "right", cell: (row) => formatRs(row.avgRate) },
  ];

  return (
    <ListingPage
      title="Raw Plastic Stock"
      description="Live lots from MySQL stock movements."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Raw Material" },
        { label: "Stock" },
      ]}
      summaries={
        <>
          <SummaryCard label="Sorted KG" value={`${formatKg(totals.sortedKg)} KG`} tone="emerald" />
          <SummaryCard label="Unsorted KG" value={`${formatKg(totals.unsortedKg)} KG`} tone="warning" />
        </>
      }
      filters={
        <FilterSelect
          label="Sorted state"
          value={filterSorted}
          onChange={(e) => router.get("/raw-material/stock", { sorted: e.target.value }, { preserveState: true })}
        >
          <option value="all">All</option>
          <option value="sorted">Sorted only</option>
          <option value="unsorted">Unsorted only</option>
        </FilterSelect>
      }
      footer={
        <Pagination
          page={lots.current_page}
          pageSize={lots.per_page}
          total={lots.total}
          onPageChange={(page) => router.get("/raw-material/stock", { sorted: filterSorted, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <p className="mb-3 text-xs font-medium text-[#0f766e]">MySQL stock lots</p>
      <DataTable columns={columns} rows={lots.data} rowKey={(row) => String(row.id)} emptyTitle="No stock on hand" />
    </ListingPage>
  );
}