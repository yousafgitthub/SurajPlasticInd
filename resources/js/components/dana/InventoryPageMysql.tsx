import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, FilterSelect, Pagination, SummaryCard, type Column } from "@/components/ui";
import { formatKg, formatPkr } from "@/lib/format";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type LotRow = {
  id: number;
  categoryName?: string;
  color: string;
  source: string | null;
  personName?: string;
  availableKg: number;
  avgRate: number;
};

type Props = {
  lots: LaravelPaginator<LotRow>;
  totals: { manufacturedKg: number; purchasedKg: number };
  filterSource: string;
};

export function InventoryPageMysql({ lots, totals, filterSource }: Props) {
  const columns: Column<LotRow>[] = [
    { id: "type", header: "Dana type", cell: (row) => `${row.categoryName ?? "—"} · ${row.color}` },
    { id: "source", header: "Source", cell: (row) => row.source ?? "—" },
    { id: "person", header: "Supplier", cell: (row) => row.personName ?? "—" },
    { id: "kg", header: "Available KG", align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "rate", header: "Avg rate", align: "right", cell: (row) => formatPkr(row.avgRate) },
  ];

  return (
    <ListingPage
      title="Dana inventory"
      description="Current manufactured and purchased Dana lots. Available KG is live stock, not period production."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Dana Operations" },
        { label: "Inventory" },
      ]}
      summaries={
        <>
          <SummaryCard label="Manufactured" value={`${formatKg(totals.manufacturedKg)} KG`} />
          <SummaryCard label="Purchased" value={`${formatKg(totals.purchasedKg)} KG`} />
          <SummaryCard label="Total on hand" value={`${formatKg(totals.manufacturedKg + totals.purchasedKg)} KG`} tone="emerald" />
        </>
      }
      filters={
        <FilterSelect
          label="Source"
          value={filterSource}
          onChange={(event) => router.get("/dana/inventory", { source: event.target.value }, { preserveState: true })}
        >
          <option value="all">All sources</option>
          <option value="manufactured">Manufactured</option>
          <option value="purchased">Purchased</option>
        </FilterSelect>
      }
      footer={
        <Pagination
          page={lots.current_page}
          pageSize={lots.per_page}
          total={lots.total}
          onPageChange={(page) =>
            router.get("/dana/inventory", { source: filterSource, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={lots.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No Dana stock on hand"
        emptyDescription="Post dana production or a Dana purchase to create inventory lots."
      />
    </ListingPage>
  );
}
