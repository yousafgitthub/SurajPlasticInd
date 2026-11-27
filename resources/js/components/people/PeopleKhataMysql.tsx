import { Link, router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, DetailPanel, FilterSelect, Pagination, type Column } from "@/components/ui";
import { formatRs } from "@/lib/format";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type PersonRow = {
  id: number;
  name: string;
  phone: string;
  roles: string[];
  balance: number;
};

type KhataRow = {
  id: number;
  entry_date: string;
  entry_type: string;
  amount: string | number;
  note: string;
  reference_type: string;
};

type Props = {
  people: LaravelPaginator<PersonRow>;
  ledger: {
    person: { id: number; name: string; phone: string; roles: { role: string }[] } | null;
    entries: LaravelPaginator<KhataRow>;
  } | null;
  filters: { role?: string; person?: string };
};

export function PeopleKhataMysql({ people, ledger, filters }: Props) {
  const columns: Column<PersonRow>[] = [
    {
      id: "name",
      header: "Person",
      cell: (row) => (
        <Link href={`/people/khata?person=${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.name}
        </Link>
      ),
    },
    { id: "phone", header: "Phone", cell: (row) => row.phone || "—" },
    { id: "roles", header: "Roles", cell: (row) => row.roles.join(", ") },
    { id: "balance", header: "Khata balance", align: "right", cell: (row) => formatRs(row.balance) },
  ];

  return (
    <ListingPage
      title="People & Khata"
      description="People and financial ledger from MySQL (receiving postings so far)."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Khata" }]}
      filters={
        <FilterSelect
          label="Role"
          value={filters.role ?? "all"}
          onChange={(e) =>
            router.get("/people/khata", { role: e.target.value === "all" ? "" : e.target.value, person: filters.person ?? "" }, { preserveState: true })
          }
        >
          <option value="all">All roles</option>
          <option value="raw_supplier">Raw supplier</option>
          <option value="dana_supplier">Dana supplier</option>
          <option value="customer">Customer</option>
          <option value="worker">Worker</option>
        </FilterSelect>
      }
      footer={
        <Pagination
          page={people.current_page}
          pageSize={people.per_page}
          total={people.total}
          onPageChange={(page) => router.get("/people/khata", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <p className="mb-3 text-xs font-medium text-[#0f766e]">MySQL — full person CRUD still pending</p>
      <DataTable columns={columns} rows={people.data as PersonRow[]} rowKey={(row) => String(row.id)} emptyTitle="No people" />

      {ledger?.person ? (
        <DetailPanel title={`Ledger — ${ledger.person.name}`} className="mt-6">
          <DataTable
            columns={[
              { id: "date", header: "Date", cell: (row: KhataRow) => row.entry_date },
              { id: "type", header: "Type", cell: (row: KhataRow) => row.entry_type },
              { id: "amount", header: "Amount", align: "right", cell: (row: KhataRow) => formatRs(Number(row.amount)) },
              { id: "note", header: "Note", cell: (row: KhataRow) => row.note },
            ]}
            rows={ledger.entries.data}
            rowKey={(row) => String(row.id)}
            emptyTitle="No Khata entries"
          />
        </DetailPanel>
      ) : null}
    </ListingPage>
  );
}