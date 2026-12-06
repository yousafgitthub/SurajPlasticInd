import { Link, router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, Pagination, PrimaryButton, SearchInput, type Column } from "@/components/ui";
import { formatRs } from "@/lib/format";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type WorkerRow = {
  id: number;
  name: string;
  phone: string;
  balance: number;
};

type Props = {
  people: LaravelPaginator<WorkerRow>;
  filters: { q?: string };
};

export function OperatorsMysql({ people, filters }: Props) {
  const columns: Column<WorkerRow>[] = [
    {
      id: "name",
      header: "Worker / operator",
      cell: (row) => (
        <Link href={`/people/khata?person=${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.name}
        </Link>
      ),
    },
    { id: "phone", header: "Phone", cell: (row) => row.phone || "—" },
    { id: "balance", header: "Khata remaining", align: "right", cell: (row) => formatRs(row.balance) },
    {
      id: "pay",
      header: "",
      cell: (row) => (
        <Link href={`/people/payroll/new?person=${row.id}`} className="text-sm text-brand-emerald hover:underline">
          Pay
        </Link>
      ),
    },
  ];

  return (
    <ListingPage
      title="Workers & operators"
      description="These are people with the worker role. The same person can also be a supplier or customer."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Finance" }, { label: "Workers" }]}
      actions={<PrimaryButton href="/people/payroll/new">New payroll</PrimaryButton>}
      filters={
        <SearchInput
          value={filters.q ?? ""}
          onChange={(value) => router.get("/people/operators", { q: value }, { preserveState: true, replace: true })}
          onSubmit={(value) => router.get("/people/operators", { q: value }, { preserveState: true, replace: true })}
          placeholder="Search name or phone"
        />
      }
      footer={
        <Pagination
          page={people.current_page}
          pageSize={people.per_page}
          total={people.total}
          onPageChange={(page) => router.get("/people/operators", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable columns={columns} rows={people.data} rowKey={(row) => String(row.id)} emptyTitle="No workers yet" />
      <p className="mt-3 text-sm text-brand-muted">
        Add a worker from People & Khata, or with + on Dana production / payroll. Do not create a second person for the same individual.
      </p>
    </ListingPage>
  );
}
