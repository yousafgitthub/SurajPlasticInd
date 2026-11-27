"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DetailPanel,
  Field,
  FilterBar,
  FilterSelect,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SearchInput,
  Select,
  StatusBadge,
  SummaryCard,
  Table,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import type { MachineOperator, OperatorPayMethod } from "@/payroll/types";
import { formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function OperatorsPage() {
  const toast = useToast();
  const { state, personById, saveOperator, ready, persistenceNote, payableOf } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState("directory");
  const [showForm, setShowForm] = useState(false);
  const [personId, setPersonId] = useState("");
  const [hallId, setHallId] = useState(state.halls[0]?.id ?? "");
  const [machineId, setMachineId] = useState("");
  const [perKgRate, setPerKgRate] = useState("5");
  const [paymentMethod, setPaymentMethod] = useState<OperatorPayMethod>("cash");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmSave, setConfirmSave] = useState(false);

  const workers = state.people.filter((person) => person.roles.includes("worker"));
  const machines = state.machines.filter((machine) => machine.hallId === hallId && machine.active);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.machineOperators.filter((op) => {
      const person = personById(op.personId);
      if (!needle) return true;
      return (
        (person?.name.toLowerCase().includes(needle) ?? false) ||
        (person?.phone.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [state.machineOperators, query, personById]);

  const selected = state.machineOperators.find((op) => op.id === selectedId) ?? filtered[0];
  const thekaFor = selected
    ? state.thekaEntries.filter((entry) => entry.operatorId === selected.id)
    : [];
  const payrollFor = selected
    ? state.payrollDocuments.filter((doc) => doc.personId === selected.personId)
    : [];

  const columns: Column<MachineOperator>[] = [
    {
      id: "worker",
      header: "Worker",
      cell: (row) => (
        <button type="button" className="font-semibold text-brand-emerald hover:underline" onClick={() => setSelectedId(row.id)}>
          {personById(row.personId)?.name ?? "—"}
        </button>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: (row) => personById(row.personId)?.phone || "—",
    },
    {
      id: "hall",
      header: "Hall",
      cell: (row) => state.halls.find((hall) => hall.id === row.hallId)?.name ?? "—",
    },
    {
      id: "machine",
      header: "Machine",
      cell: (row) => state.machines.find((machine) => machine.id === row.machineId)?.name ?? "—",
    },
    {
      id: "rate",
      header: "Per-KG rate",
      align: "right",
      cell: (row) => formatRs(row.perKgRate),
    },
    { id: "method", header: "Pay method", cell: (row) => row.paymentMethod },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.active ? "active" : "inactive"} />,
    },
  ];

  const persist = () => {
    const result = saveOperator({
      personId,
      hallId,
      machineId,
      perKgRate: Number(perKgRate) || 0,
      paymentMethod,
      active: true,
      notes,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save", description: result.errors[0] });
      return;
    }
    setErrors([]);
    setShowForm(false);
    setSelectedId(result.operator.id);
    toast.push({ tone: "success", title: "Operator saved", description: persistenceNote });
  };

  return (
    <ListingPage
      title="Machine Operators"
      description="Workers assigned to halls/machines with configured per-KG Theka rates. One person record — Worker role required."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "People & Finance" },
        { label: "Machine Operators" },
      ]}
      actions={
        <>
          <OutlineButton href="/people/operators/theka">Dana Theka</OutlineButton>
          <PrimaryButton type="button" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" /> Assign operator
          </PrimaryButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label="Operators" value={String(state.machineOperators.length)} hint={persistenceNote} />
          <SummaryCard label="Active" value={String(state.machineOperators.filter((op) => op.active).length)} tone="emerald" />
          <SummaryCard label="Theka entries" value={String(state.thekaEntries.length)} tone="blue" />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search worker..." aria-label="Search operators" />
        </FilterBar>
      }
    >
      {showForm ? (
        <FormSection title="Assign machine operator">
          {errors.length ? (
            <div className="sm:col-span-2 rounded-card border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#991b1b]">
              <ul className="list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          ) : null}
          <Field label="Worker" htmlFor="op-person" required>
            <Select id="op-person" value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">Select worker</option>
              {workers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                  {person.phone ? ` · ${person.phone}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hall" htmlFor="op-hall" required>
            <Select
              id="op-hall"
              value={hallId}
              onChange={(e) => {
                setHallId(e.target.value);
                setMachineId("");
              }}
            >
              {state.halls.map((hall) => (
                <option key={hall.id} value={hall.id}>{hall.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Machine" htmlFor="op-machine" required>
            <Select id="op-machine" value={machineId} onChange={(e) => setMachineId(e.target.value)}>
              <option value="">Select machine</option>
              {machines.map((machine) => (
                <option key={machine.id} value={machine.id}>{machine.name}</option>
              ))}
            </Select>
          </Field>
          <FormField id="op-rate" label="Per-KG rate" type="number" min="0" step="0.01" value={perKgRate} onChange={(e) => setPerKgRate(e.target.value)} />
          <Field label="Payment method" htmlFor="op-method">
            <Select id="op-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as OperatorPayMethod)}>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="op-notes">
              <Textarea id="op-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <OutlineButton type="button" onClick={() => setShowForm(false)}>Cancel</OutlineButton>
            <PrimaryButton type="button" onClick={() => setConfirmSave(true)}>Save assignment</PrimaryButton>
          </div>
        </FormSection>
      ) : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          loading={!ready}
          emptyTitle="No operators assigned"
          emptyDescription="Assign a worker with the Worker role to a Dana machine."
        />

        {selected ? (
          <div className="space-y-4">
            <DetailPanel
              title={personById(selected.personId)?.name ?? "Operator"}
              description={`${state.machines.find((m) => m.id === selected.machineId)?.name ?? ""} · ${formatRs(selected.perKgRate)} / KG`}
              actions={
                <OutlineButton href={`/people/khata?person=${selected.personId}`} size="sm">
                  Person profile
                </OutlineButton>
              }
            >
              <p className="text-sm text-brand-muted">
                Method: {selected.paymentMethod} · Khata payable {formatRs(payableOf(selected.personId))}
              </p>
              <p className="mt-1 text-sm">{selected.notes || "No notes"}</p>
            </DetailPanel>

            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: "directory", label: "Overview" },
                { id: "production", label: "Production" },
                { id: "earnings", label: "Earnings" },
                { id: "payments", label: "Payments" },
              ]}
            />

            {tab === "directory" ? (
              <DetailPanel title="Assignment">
                <p className="text-sm">
                  Hall {state.halls.find((h) => h.id === selected.hallId)?.name} · Machine{" "}
                  {state.machines.find((m) => m.id === selected.machineId)?.name}
                </p>
                <p className="mt-2 text-sm">
                  <Link href="/people/operators/theka" className="text-brand-emerald hover:underline">
                    Record Dana Theka
                  </Link>
                </p>
              </DetailPanel>
            ) : null}

            {tab === "production" || tab === "earnings" ? (
              <DetailPanel title="Theka / earnings">
                {thekaFor.length ? (
                  <Table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Ref</th>
                        <th className="text-right">KG</th>
                        <th className="text-right">Earning</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {thekaFor.map((entry) => (
                        <tr key={entry.id}>
                          <td>{entry.date}</td>
                          <td>{entry.number}</td>
                          <td className="text-right">{entry.productionKg}</td>
                          <td className="text-right">{formatRs(entry.earningAmount)}</td>
                          <td><StatusBadge status={entry.approvalStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <p className="text-sm text-brand-muted">No Theka entries yet.</p>
                )}
              </DetailPanel>
            ) : null}

            {tab === "payments" ? (
              <DetailPanel title="Payroll / advances">
                {payrollFor.length ? (
                  <ul className="space-y-1 text-sm">
                    {payrollFor.map((doc) => (
                      <li key={doc.id}>
                        <Link href={`/people/payroll/${doc.id}`} className="text-brand-emerald hover:underline">
                          {doc.number}
                        </Link>{" "}
                        · {doc.periodType} · paid {formatRs(doc.paidAmount)} · out {formatRs(doc.outstandingAmount)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-brand-muted">No payroll documents. Create one under Payroll.</p>
                )}
              </DetailPanel>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmationDialog
        open={confirmSave}
        title="Save operator assignment?"
        description="Links the worker to hall/machine and stores the per-KG rate for Theka."
        confirmLabel="Save"
        tone="primary"
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => {
          setConfirmSave(false);
          persist();
        }}
      />
    </ListingPage>
  );
}
