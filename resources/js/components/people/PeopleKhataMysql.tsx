import { useState } from "react";
import { Link, router, useForm } from "@inertiajs/react";
import { AlertCircle, Banknote, BarChart3, Plus, TrendingUp } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  Badge,
  DataTable,
  DetailPanel,
  FormField,
  Modal,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  SummaryCard,
  Table,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

const MONEY_EPS = 0.01;

type KhataStatus = "empty" | "unpaid" | "partial" | "paid";

function khataStatus(total: number, remaining: number, paid = Math.max(total - remaining, 0)): KhataStatus {
  if (total <= MONEY_EPS && Math.abs(remaining) <= MONEY_EPS) {
    return "empty";
  }
  if (remaining <= MONEY_EPS) {
    return "paid";
  }
  if (paid > MONEY_EPS) {
    return "partial";
  }
  return "unpaid";
}

function KhataStatusBadge({ status }: { status: KhataStatus }) {
  if (status === "empty") {
    return null;
  }
  if (status === "paid") {
    return <Badge variant="success">Paid</Badge>;
  }
  if (status === "partial") {
    return <Badge variant="warning">Partial</Badge>;
  }
  return <Badge variant="danger">Unpaid</Badge>;
}

function remainingClass(status: KhataStatus) {
  if (status === "paid") {
    return "khata-amount-settled";
  }
  if (status === "empty") {
    return "khata-amount-muted";
  }
  return "khata-amount-remaining";
}

type PersonRow = {
  id: number;
  name: string;
  remaining: number;
  receivableRemaining: number;
  payableRemaining: number;
  total: number;
};

type PaymentRow = {
  date: string;
  description: string;
  amount: number;
  href: string | null;
};

type Props = {
  people: LaravelPaginator<PersonRow>;
  ledger: {
    person: { id: number; name: string };
    total: number;
    paid: number;
    remaining: number;
    receivableRemaining: number;
    payableRemaining: number;
    payments: PaymentRow[];
  } | null;
  filters: { person?: string; q?: string };
};

export function PeopleKhataMysql({ people, ledger, filters }: Props) {
  const busy = useMutationBusy();
  const [showPayment, setShowPayment] = useState(false);
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/khata", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PersonRow>[] = [
    {
      id: "name",
      header: "Name",
      cell: (row) => {
        const status = khataStatus(row.total, row.remaining);
        return (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-semibold text-brand-navy">{row.name}</span>
            <KhataStatusBadge status={status} />
          </span>
        );
      },
    },
    {
      id: "receivable",
      header: "Customer receivable",
      align: "right",
      cell: (row) => (
        <span className={row.receivableRemaining > MONEY_EPS ? remainingClass("unpaid") : "khata-amount-muted"}>
          {formatPkr(Math.max(row.receivableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "payable",
      header: "Supplier payable",
      align: "right",
      cell: (row) => (
        <span className={row.payableRemaining > MONEY_EPS ? remainingClass("unpaid") : "khata-amount-muted"}>
          {formatPkr(Math.max(row.payableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "total",
      header: "Total",
      align: "right",
      cell: (row) => <span className="khata-amount-total">{formatPkr(row.total)}</span>,
    },
  ];

  const detailStatus = ledger ? khataStatus(ledger.total, ledger.remaining, ledger.paid) : "empty";

  return (
    <ListingPage
      className="khata-page"
      title="Khata"
      description="Customer receivable and supplier payable are shown separately. People with no open amount on either side are hidden."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Khata" }]}
      filters={
        <SearchInput
          value={filters.q ?? ""}
          onChange={(value) => applyFilters({ q: value, person: filters.person ?? "" })}
          onSubmit={(value) => applyFilters({ q: value, person: filters.person ?? "" })}
          placeholder="Search by name"
        />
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
      <DataTable
        className="khata-table"
        columns={columns}
        rows={people.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No outstanding balances"
        rowClassName={(row) => (filters.person === String(row.id) ? "is-selected" : undefined)}
        onRowClick={(row) =>
          router.get("/people/khata", { q: filters.q ?? "", person: String(row.id) }, { preserveState: true })
        }
      />

      {ledger?.person ? (
        <DetailPanel
          title={ledger.person.name}
          className="mt-6"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <KhataStatusBadge status={detailStatus} />
              <PrimaryButton type="button" onClick={() => setShowPayment(true)}>
                <Plus className="h-4 w-4" aria-hidden />
                Add Payment
              </PrimaryButton>
            </div>
          }
        >
          <div className="khata-summaries">
            <SummaryCard
              className="khata-card-total"
              label="Total"
              accent="slate"
              icon={BarChart3}
              value={<span className="khata-amount-total">{formatPkr(ledger.total)}</span>}
            />
            <SummaryCard
              className="khata-card-paid"
              label="Total paid"
              accent="teal"
              icon={Banknote}
              value={<span className="khata-amount-paid">{formatPkr(ledger.paid)}</span>}
            />
            <SummaryCard
              className={ledger.receivableRemaining > MONEY_EPS ? "khata-card-remaining" : "khata-card-remaining is-settled"}
              label="Customer receivable"
              accent="green"
              icon={TrendingUp}
              value={
                <span className={remainingClass(ledger.receivableRemaining > MONEY_EPS ? "unpaid" : "paid")}>
                  {formatPkr(Math.max(ledger.receivableRemaining, 0))}
                </span>
              }
            />
            <SummaryCard
              className={ledger.payableRemaining > MONEY_EPS ? "khata-card-remaining is-partial" : "khata-card-remaining is-settled"}
              label="Supplier payable"
              accent="orange"
              icon={AlertCircle}
              value={
                <span className={remainingClass(ledger.payableRemaining > MONEY_EPS ? "unpaid" : "paid")}>
                  {formatPkr(Math.max(ledger.payableRemaining, 0))}
                </span>
              }
            />
          </div>
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-semibold">Payment history</h3>
            {ledger.payments.length === 0 && detailStatus === "empty" ? (
              <p className="text-sm text-brand-muted">No payments yet.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.payments.map((row, index) => (
                    <tr key={`${row.date}-${row.description}-${index}`}>
                      <td>{formatDisplayDate(row.date)}</td>
                      <td>
                        <span className="inline-flex flex-wrap items-center gap-2">
                          {row.href ? (
                            <Link href={row.href} className="khata-history-link font-semibold">
                              {row.description}
                            </Link>
                          ) : (
                            <span className="khata-history-link font-semibold">{row.description}</span>
                          )}
                          <Badge variant="success">Paid</Badge>
                        </span>
                      </td>
                      <td className="text-right">
                        <span className="khata-pay-amount">{formatPkr(row.amount)}</span>
                      </td>
                    </tr>
                  ))}
                  {ledger.receivableRemaining > MONEY_EPS ? (
                    <tr className="khata-outstanding-row">
                      <td colSpan={2}>Customer receivable remaining</td>
                      <td className="text-right tabular-nums">{formatPkr(ledger.receivableRemaining)}</td>
                    </tr>
                  ) : null}
                  {ledger.payableRemaining > MONEY_EPS ? (
                    <tr className="khata-outstanding-row">
                      <td colSpan={2}>Supplier payable remaining</td>
                      <td className="text-right tabular-nums">{formatPkr(ledger.payableRemaining)}</td>
                    </tr>
                  ) : null}
                </tbody>
              </Table>
            )}
          </div>
        </DetailPanel>
      ) : (
        <p className="mt-4 text-sm text-brand-muted">Select a person to see their payment history.</p>
      )}

      {ledger?.person && showPayment ? (
        <AddPaymentModal
          personId={ledger.person.id}
          personName={ledger.person.name}
          query={filters.q ?? ""}
          busy={busy}
          onClose={() => setShowPayment(false)}
        />
      ) : null}
    </ListingPage>
  );
}

function AddPaymentModal({
  personId,
  personName,
  query,
  busy,
  onClose,
}: {
  personId: number;
  personName: string;
  query: string;
  busy: boolean;
  onClose: () => void;
}) {
  const form = useForm({
    payment_date: todayIsoDate(),
    amount: "",
  });
  const formError = (form.errors as Record<string, string | undefined>).form;
  const save = () => {
    form.transform((data) => ({
      payment_date: data.payment_date,
      amount: Number(data.amount) || 0,
    }));
    form.post(`/people/khata/${personId}/payments?q=${encodeURIComponent(query)}`, {
      preserveScroll: true,
      onSuccess: () => onClose(),
    });
  };

  return (
    <Modal
      open
      title="Add payment"
      description={`Record a payment for ${personName}.`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <OutlineButton type="button" onClick={onClose}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="button" processing={form.processing || busy} onClick={save}>
            Save payment
          </PrimaryButton>
        </>
      }
    >
      <div className="space-y-3">
        <FormField id="khata-person" label="Person" value={personName} disabled />
        <FormField
          id="khata-date"
          label="Date"
          type="date"
          required
          value={form.data.payment_date}
          error={form.errors.payment_date}
          onChange={(event) => form.setData("payment_date", event.target.value)}
        />
        <FormField
          id="khata-amount"
          label="Amount"
          type="text"
          inputMode="decimal"
          required
          value={form.data.amount}
          error={form.errors.amount}
          onChange={(event) => form.setData("amount", event.target.value)}
        />
        {formError ? <p className="text-sm text-red-700">{formError}</p> : null}
      </div>
    </Modal>
  );
}
