"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { useAppSearchParams as useSearchParams } from "@/lib/inertia-navigation";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DetailPanel,
  FilterBar,
  FilterSelect,
  OutlineButton,
  PrimaryButton,
  SearchInput,
  SummaryCard,
  Table,
  Tabs,
  type Column,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { Person, PersonRole } from "@/rawPlastic/types";
import { buildPersonLedger } from "@/sales/utils";

const roleLabels: Record<PersonRole, string> = {
  raw_supplier: "Raw Plastic Supplier",
  dana_supplier: "Dana Supplier",
  customer: "Customer",
  worker: "Worker",
};

function roleHref(type: string, id: string) {
  if (type === "plastic_receipt") return `/raw-material/receiving/${id}`;
  if (type === "dana_purchase") return `/dana/purchases/${id}`;
  if (type === "sales_invoice") return `/sales/invoices/${id}`;
  if (type === "payment_doc") return `/sales/payments/${id}`;
  if (type === "theka") return `/people/operators/theka`;
  if (type === "payroll") return `/people/payroll/${id}`;
  return "#";
}

export function PeopleKhataPage() {
  const params = useSearchParams();
  const selectedParam = params.get("person");
  const tabParam = params.get("tab");
  const { state, ready, persistenceNote, payableOf, receivableOf, khataBalance } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [balanceFilter, setBalanceFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(selectedParam ?? "");
  const [tab, setTab] = useState(tabParam ?? "overview");

  const people = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.people
      .filter((person) => {
        if (roleFilter !== "all" && !person.roles.includes(roleFilter as PersonRole)) return false;
        const payable = payableOf(person.id);
        const receivable = receivableOf(person.id);
        if (balanceFilter === "payable" && payable <= 0) return false;
        if (balanceFilter === "receivable" && receivable <= 0) return false;
        if (!needle) return true;
        return (
          person.name.toLowerCase().includes(needle) ||
          person.phone.toLowerCase().includes(needle) ||
          person.roles.some((role) => roleLabels[role].toLowerCase().includes(needle) || role.includes(needle))
        );
      })
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.people, query, roleFilter, balanceFilter, payableOf, receivableOf]);

  const selected =
    state.people.find((person) => person.id === (selectedId || selectedParam || "")) ?? people[0];

  const entries = selected ? state.khata.filter((entry) => entry.personId === selected.id) : [];
  const ledger = buildPersonLedger(entries);
  const payable = selected ? payableOf(selected.id) : 0;
  const receivable = selected ? receivableOf(selected.id) : 0;
  const net = selected ? khataBalance(selected.id) : 0;

  const rawLots = selected
    ? state.lots.filter((lot) => lot.personId === selected.id && lot.availableKg > 0)
    : [];
  const plasticReceipts = selected ? state.receipts.filter((receipt) => receipt.personId === selected.id) : [];
  const danaPurchases = selected
    ? state.danaPurchases.filter((purchase) => purchase.personId === selected.id)
    : [];
  const orders = selected ? state.customerOrders.filter((order) => order.personId === selected.id) : [];
  const invoices = selected
    ? state.salesInvoices.filter((invoice) => invoice.personId === selected.id)
    : [];
  const payments = selected
    ? state.paymentDocuments.filter((doc) => doc.personId === selected.id)
    : [];

  const lastTx = entries
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];

  const columns: Column<Person>[] = [
    {
      id: "name",
      header: "Person",
      cell: (row) => (
        <button
          type="button"
          className="font-semibold text-brand-emerald hover:underline"
          onClick={() => {
            setSelectedId(row.id);
            setTab("overview");
          }}
        >
          {row.name}
        </button>
      ),
    },
    {
      id: "roles",
      header: "Roles",
      cell: (row) => row.roles.map((role) => roleLabels[role]).join(", "),
    },
    { id: "phone", header: "Phone", cell: (row) => row.phone || "—" },
    {
      id: "payable",
      header: "Payable",
      align: "right",
      cell: (row) => formatRs(payableOf(row.id)),
    },
    {
      id: "receivable",
      header: "Receivable",
      align: "right",
      cell: (row) => formatRs(receivableOf(row.id)),
    },
  ];

  return (
    <ListingPage
      title="People & Khata"
      description="One person record can hold Raw Plastic Supplier, Dana Supplier, Customer, and Worker roles. Material KG and money stay linked without duplicate people or ledger rows."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "People & Finance" },
        { label: "People & Khata" },
      ]}
      actions={
        <>
          <OutlineButton href="/sales/payments/new">New payment</OutlineButton>
          <PrimaryButton href="/sales/invoices/new">New invoice</PrimaryButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label="People" value={String(state.people.length)} hint={persistenceNote} />
          <SummaryCard
            label="Open payables"
            value={formatRs(state.people.reduce((sum, person) => sum + Math.max(payableOf(person.id), 0), 0))}
            tone="danger"
          />
          <SummaryCard
            label="Open receivables"
            value={formatRs(state.people.reduce((sum, person) => sum + Math.max(receivableOf(person.id), 0), 0))}
            tone="emerald"
          />
          <SummaryCard
            label="Selected net"
            value={formatRs(net)}
            tone={net > 0 ? "danger" : net < 0 ? "emerald" : "blue"}
            hint="Positive = we owe them; negative = they owe us"
          />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, phone, role..." aria-label="Search people" />
          <FilterSelect label="Role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="raw_supplier">Raw Plastic Supplier</option>
            <option value="dana_supplier">Dana Supplier</option>
            <option value="customer">Customer</option>
            <option value="worker">Worker</option>
          </FilterSelect>
          <FilterSelect label="Balance" value={balanceFilter} onChange={(e) => setBalanceFilter(e.target.value)}>
            <option value="all">Any balance</option>
            <option value="payable">Has payable</option>
            <option value="receivable">Has receivable</option>
          </FilterSelect>
        </FilterBar>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <DataTable
          columns={columns}
          rows={people}
          rowKey={(row) => row.id}
          loading={!ready}
          emptyTitle="No people yet"
          emptyDescription="Add a person from Receiving, Dana Purchases, or Orders."
        />

        {selected ? (
          <div className="space-y-4">
            <DetailPanel
              title={selected.name}
              description={selected.phone || "No phone"}
              actions={
                <OutlineButton href={`/sales/payments/new?person=${selected.id}`} size="sm">
                  Record payment
                </OutlineButton>
              }
            >
              <p className="text-sm text-brand-muted">
                Roles: {selected.roles.map((role) => roleLabels[role]).join(" · ")}
              </p>
              <p className="mt-2 text-sm">
                Payable <strong>{formatRs(payable)}</strong> · Receivable <strong>{formatRs(receivable)}</strong>
              </p>
              {lastTx ? (
                <p className="mt-1 text-xs text-brand-muted">
                  Last transaction {lastTx.date}: {lastTx.note}
                </p>
              ) : null}
            </DetailPanel>

            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: "overview", label: "Overview" },
                { id: "material", label: "Material" },
                { id: "trades", label: "Purchases/Sales" },
                { id: "payments", label: "Payments" },
                { id: "ledger", label: "Ledger" },
              ]}
            />

            {tab === "overview" ? (
              <DetailPanel title="Overview">
                <DetailGridLite
                  items={[
                    { label: "Notes", value: selected.notes || "—" },
                    { label: "Raw stock linked", value: `${formatKg(rawLots.reduce((s, l) => s + l.availableKg, 0))} KG` },
                    { label: "Plastic receipts", value: String(plasticReceipts.length) },
                    { label: "Dana purchases", value: String(danaPurchases.length) },
                    { label: "Orders", value: String(orders.length) },
                    { label: "Invoices", value: String(invoices.length) },
                    { label: "Payment docs", value: String(payments.length) },
                  ]}
                />
              </DetailPanel>
            ) : null}

            {tab === "material" ? (
              <DetailPanel title="Material transactions">
                <p className="mb-2 text-sm font-medium">Raw plastic lots</p>
                {rawLots.length ? (
                  <ul className="mb-4 space-y-1 text-sm">
                    {rawLots.map((lot) => (
                      <li key={lot.id}>
                        {lot.color} · {lot.sortedState} · {formatKg(lot.availableKg)} KG ·{" "}
                        <Link href={`/raw-material/stock`} className="text-brand-emerald hover:underline">
                          stock
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 text-sm text-brand-muted">No open raw lots for this person.</p>
                )}
                <p className="mb-2 text-sm font-medium">Plastic receipts</p>
                {plasticReceipts.length ? (
                  <ul className="space-y-1 text-sm">
                    {plasticReceipts.map((receipt) => (
                      <li key={receipt.id}>
                        <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
                          {receipt.number}
                        </Link>{" "}
                        · {formatKg(receipt.totalKg)} KG · {formatRs(receipt.outstandingAmount)} outstanding
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-brand-muted">No plastic receipts.</p>
                )}
              </DetailPanel>
            ) : null}

            {tab === "trades" ? (
              <DetailPanel title="Purchases / Sales">
                <p className="mb-2 text-sm font-medium">Dana purchases</p>
                {danaPurchases.length ? (
                  <ul className="mb-4 space-y-1 text-sm">
                    {danaPurchases.map((purchase) => (
                      <li key={purchase.id}>
                        <Link href={`/dana/purchases/${purchase.id}`} className="text-brand-emerald hover:underline">
                          {purchase.number}
                        </Link>{" "}
                        · {formatRs(purchase.totalAmount)} · out {formatRs(purchase.outstandingAmount)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 text-sm text-brand-muted">No Dana purchases.</p>
                )}
                <p className="mb-2 text-sm font-medium">Customer orders</p>
                {orders.length ? (
                  <ul className="mb-4 space-y-1 text-sm">
                    {orders.map((order) => (
                      <li key={order.id}>
                        <Link href={`/sales/orders/${order.id}`} className="text-brand-emerald hover:underline">
                          {order.number}
                        </Link>{" "}
                        · {formatRs(order.totalAmount)} · {order.fulfilmentStatus}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 text-sm text-brand-muted">No orders.</p>
                )}
                <p className="mb-2 text-sm font-medium">Sales invoices</p>
                {invoices.length ? (
                  <ul className="space-y-1 text-sm">
                    {invoices.map((invoice) => (
                      <li key={invoice.id}>
                        <Link href={`/sales/invoices/${invoice.id}`} className="text-brand-emerald hover:underline">
                          {invoice.number}
                        </Link>{" "}
                        · {formatRs(invoice.totalAmount)} · out {formatRs(invoice.outstandingAmount)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-brand-muted">No invoices.</p>
                )}
              </DetailPanel>
            ) : null}

            {tab === "payments" ? (
              <DetailPanel
                title="Payments"
                actions={
                  <OutlineButton href={`/sales/payments/new?person=${selected.id}`} size="sm">
                    New
                  </OutlineButton>
                }
              >
                {payments.length ? (
                  <Table>
                    <thead>
                      <tr>
                        <th>Doc</th>
                        <th>Date</th>
                        <th>Direction</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((doc) => (
                        <tr key={doc.id}>
                          <td>
                            <Link href={`/sales/payments/${doc.id}`} className="text-brand-emerald hover:underline">
                              {doc.number}
                            </Link>
                          </td>
                          <td>{doc.date}</td>
                          <td>{doc.direction}</td>
                          <td className="text-right">{formatRs(doc.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <p className="text-sm text-brand-muted">No payment documents for this person.</p>
                )}
              </DetailPanel>
            ) : null}

            {tab === "ledger" ? (
              <DetailPanel title="Ledger">
                <p className="mb-2 text-xs text-brand-muted">
                  Debit = receivable or supplier payment. Credit = payable or customer receipt. Running balance: positive debit (they owe us), negative credit (we owe them).
                </p>
                {ledger.length ? (
                  <Table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Reference</th>
                        <th>Description</th>
                        <th className="text-right">Debit</th>
                        <th className="text-right">Credit</th>
                        <th className="text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.map((row) => (
                        <tr key={row.id}>
                          <td>{row.date}</td>
                          <td>
                            <Link
                              href={roleHref(row.referenceType, row.referenceId)}
                              className="text-brand-emerald hover:underline"
                            >
                              {row.referenceType}
                            </Link>
                          </td>
                          <td>{row.description}</td>
                          <td className="text-right">{row.debit ? formatRs(row.debit) : "—"}</td>
                          <td className="text-right">{row.credit ? formatRs(row.credit) : "—"}</td>
                          <td className="text-right">{formatRs(row.runningBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <p className="text-sm text-brand-muted">No ledger entries yet.</p>
                )}
              </DetailPanel>
            ) : null}
          </div>
        ) : null}
      </div>
    </ListingPage>
  );
}

function DetailGridLite({ items }: { items: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <dl className="detail-grid">
      {items.map((item) => (
        <div key={item.label} className="detail-grid-item">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
