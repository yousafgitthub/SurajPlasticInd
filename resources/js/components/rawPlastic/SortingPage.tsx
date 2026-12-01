"use client";

import { useState } from "react";
import { Link } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { useAppSearchParams as useSearchParams } from "@/lib/inertia-navigation";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DetailPanel,
  Field,
  FormField,
  FormSection,
  Input,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  StatusBadge,
  SummaryCard,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { SortingBatch, SortingOutputLine } from "@/rawPlastic/types";
import { categoryName, roundKg, todayIsoDate } from "@/rawPlastic/utils";
import { blankSortingOutput } from "./lineHelpers";

export function SortingPage() {
  const params = useSearchParams();
  const focusBatch = params.get("batch");
  const [tab, setTab] = useState<"new" | "history">(focusBatch ? "history" : "new");

  return (
    <div className="w-full space-y-4">
      <ListingPage
        title="Plastic Sorting"
        description="Sorting is separate from receiving. Classified outputs plus unsorted remainder must equal the input KG."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Raw Material" },
          { label: "Plastic Sorting" },
        ]}
        summaries={null}
      >
        <Tabs
          value={tab}
          onChange={(id) => setTab(id as "new" | "history")}
          items={[
            { id: "new", label: "New sorting" },
            { id: "history", label: "Sorting history" },
          ]}
        />
      </ListingPage>
      {tab === "new" ? <SortingForm /> : <SortingHistory focusId={focusBatch} />}
    </div>
  );
}

function SortingForm() {
  const toast = useToast();
  const { state, saveSorting, personById, receiptById, persistenceNote } = useFactoryStore();
  const unsortedLots = state.lots.filter((lot) => lot.sortedState === "unsorted" && lot.availableKg > 0);
  const [date, setDate] = useState(todayIsoDate());
  const [sourceLotId, setSourceLotId] = useState(unsortedLots[0]?.id ?? "");
  const [hall, setHall] = useState("Hall A");
  const [operator, setOperator] = useState("");
  const [notes, setNotes] = useState("");
  const [inputKg, setInputKg] = useState("");
  const [remainderKg, setRemainderKg] = useState("0");
  const [outputs, setOutputs] = useState<SortingOutputLine[]>([
    blankSortingOutput(state.categories, []),
    blankSortingOutput(state.categories, []),
    blankSortingOutput(state.categories, []),
  ]);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);

  const source = state.lots.find((lot) => lot.id === sourceLotId);
  const input = Number(inputKg) || 0;
  const remainder = Number(remainderKg) || 0;
  const classified = roundKg(outputs.reduce((sum, line) => sum + (Number(line.qtyKg) || 0), 0));
  const accounted = roundKg(classified + remainder);

  // Prefill example-friendly defaults when selecting a large unsorted lot
  const applyExampleSplit = () => {
    if (!source) return;
    const qty = Math.min(source.availableKg, 1000);
    setInputKg(String(qty));
    if (qty >= 1000) {
      setOutputs([
        { id: "ex1", categoryId: "cat_colorful", colorId: "", color: "Colorful", qtyKg: 300 },
        { id: "ex2", categoryId: "cat_white", colorId: "", color: "White", qtyKg: 400 },
        { id: "ex3", categoryId: "cat_milky", colorId: "", color: "Milky", qtyKg: 100 },
      ]);
      setRemainderKg("200");
    }
  };

  const persist = (status: "draft" | "posted") => {
    const result = saveSorting({
      date,
      sourceLotId,
      hall,
      operator,
      notes,
      inputKg: input,
      outputs: outputs.map((line) => ({ ...line, qtyKg: Number(line.qtyKg) || 0 })),
      unsortedRemainderKg: remainder,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save sorting", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Sorting posted" : "Sorting draft saved",
      description: `${result.batch.number}. ${persistenceNote}`,
    });
    setInputKg("");
    setRemainderKg("0");
    setOutputs([blankSortingOutput(state.categories, [])]);
    setNotes("");
  };

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setConfirmPost(true);
        }}
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        {errors.length ? (
          <div className="rounded-card border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#991b1b]" role="alert">
            <ul className="list-disc space-y-1 pl-5">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {!unsortedLots.length ? (
          <p className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
            No unsorted stock is available. Post a Mixed / Unsorted receipt first.
          </p>
        ) : null}

        <FormSection title="Source">
          <FormField id="sort-date" label="Sorting date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
          <Field label="Source unsorted lot" htmlFor="source-lot" required>
            <Select
              id="source-lot"
              value={sourceLotId}
              onChange={(event) => {
                setSourceLotId(event.target.value);
                setInputKg("");
              }}
            >
              <option value="">Select lot</option>
              {unsortedLots.map((lot) => {
                const person = personById(lot.personId);
                const receipt = receiptById(lot.sourceReceiptId);
                return (
                  <option key={lot.id} value={lot.id}>
                    {receipt?.number ?? "Receipt"} · {person?.name ?? "Person"} · {categoryName(state.categories, lot.categoryId)} /{" "}
                    {lot.color} · {formatKg(lot.availableKg)} KG
                  </option>
                );
              })}
            </Select>
          </Field>
          <FormField id="hall" label="Hall / location" value={hall} onChange={(event) => setHall(event.target.value)} />
          <FormField id="operator" label="Operator" value={operator} onChange={(event) => setOperator(event.target.value)} />
          <FormField
            id="input-kg"
            label="Input KG"
            type="number"
            min="0"
            step="0.001"
            required
            value={inputKg}
            onChange={(event) => setInputKg(event.target.value)}
            hint={source ? `Available on lot: ${formatKg(source.availableKg)} KG` : undefined}
          />
          <div className="flex items-end">
            <OutlineButton type="button" onClick={applyExampleSplit} disabled={!source}>
              Fill 1000→300/400/100/200 example
            </OutlineButton>
          </div>
        </FormSection>

        <FormSection
          title="Classified outputs"
          description="Use sorted categories only. Keep leftover unsorted in the remainder field."
          actions={
            <OutlineButton
              type="button"
              size="sm"
              onClick={() => setOutputs((current) => [...current, blankSortingOutput(state.categories, [])])}
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add output
            </OutlineButton>
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {outputs.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Output ${index + 1}`} htmlFor={`out-cat-${line.id}`} required>
                    <Select
                      id={`out-cat-${line.id}`}
                      value={line.categoryId}
                      onChange={(event) => {
                        const category = state.categories.find((entry) => entry.id === event.target.value);
                        setOutputs((current) =>
                          current.map((entry) =>
                            entry.id === line.id
                              ? {
                                  ...entry,
                                  categoryId: event.target.value,
                                  color: category?.name ?? entry.color,
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      {state.categories
                        .filter((entry) => entry.active && !entry.isUnsortedBucket)
                        .map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`out-color-${line.id}`}
                    label="Color"
                    required
                    value={line.color}
                    onChange={(event) =>
                      setOutputs((current) =>
                        current.map((entry) => (entry.id === line.id ? { ...entry, color: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`out-qty-${line.id}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    value={line.qtyKg || ""}
                    onChange={(event) =>
                      setOutputs((current) =>
                        current.map((entry) =>
                          entry.id === line.id ? { ...entry, qtyKg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-2">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={outputs.length === 1}
                    aria-label={`Remove output ${index + 1}`}
                    onClick={() => setOutputs((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Remainder & notes">
          <FormField
            id="remainder"
            label="Unsorted remainder KG"
            type="number"
            min="0"
            step="0.001"
            required
            value={remainderKg}
            onChange={(event) => setRemainderKg(event.target.value)}
          />
          <Field label="Reconciliation" htmlFor="recon">
            <Input
              id="recon"
              readOnly
              value={`Classified ${formatKg(classified)} + remainder ${formatKg(remainder)} = ${formatKg(accounted)} / input ${formatKg(input)}`}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="sort-notes">
              <Textarea id="sort-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </Field>
          </div>
        </FormSection>
        <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border pt-4">
          <SecondaryButton type="button" onClick={() => persist("draft")} disabled={!unsortedLots.length}>
            Save draft
          </SecondaryButton>
          <PrimaryButton type="submit" disabled={!unsortedLots.length}>
            Post sorting
          </PrimaryButton>
        </div>
      </form>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this sorting batch?"
        description="Unsorted stock will decrease and sorted lots will increase. Differences are not discarded."
        confirmLabel="Post sorting"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          persist("posted");
        }}
      />
    </>
  );
}

function SortingHistory({ focusId }: { focusId: string | null }) {
  const { state, personById, receiptById } = useFactoryStore();
  const columns: Column<SortingBatch>[] = [
    {
      id: "number",
      header: "Batch",
      cell: (row) => <span className="font-semibold">{row.number}</span>,
    },
    { id: "date", header: "Date", cell: (row) => row.date },
    {
      id: "source",
      header: "Source receipt",
      cell: (row) => {
        const receipt = receiptById(row.sourceReceiptId);
        return receipt ? (
          <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
            {receipt.number}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      id: "person",
      header: "Supplier",
      cell: (row) => {
        const receipt = receiptById(row.sourceReceiptId);
        const person = receipt ? personById(receipt.personId) : undefined;
        return person ? (
          <Link href={`/people/khata?person=${person.id}`} className="hover:underline">
            {person.name}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      id: "input",
      header: "Input KG",
      align: "right",
      cell: (row) => formatKg(row.inputKg),
    },
    {
      id: "remainder",
      header: "Unsorted left",
      align: "right",
      cell: (row) => formatKg(row.unsortedRemainderKg),
    },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  const rows = state.sortings;
  const focused = focusId ? state.sortings.find((entry) => entry.id === focusId) : undefined;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Sorting batches" value={String(rows.length)} />
        <SummaryCard
          label="Posted input KG"
          value={`${formatKg(rows.filter((entry) => entry.status === "posted").reduce((sum, entry) => sum + entry.inputKg, 0))} KG`}
          tone="emerald"
        />
        <SummaryCard
          label="Posted remainder KG"
          value={`${formatKg(rows.filter((entry) => entry.status === "posted").reduce((sum, entry) => sum + entry.unsortedRemainderKg, 0))} KG`}
          tone="warning"
        />
      </div>
      {focused ? (
        <DetailPanel title={`${focused.number} detail`}>
          <p className="mb-3 text-sm text-brand-muted">
            Input {formatKg(focused.inputKg)} KG → remainder {formatKg(focused.unsortedRemainderKg)} KG
          </p>
          <ul className="space-y-1 text-sm">
            {focused.outputs.map((line) => (
              <li key={line.id}>
                {categoryName(state.categories, line.categoryId)} / {line.color}: {formatKg(line.qtyKg)} KG
              </li>
            ))}
          </ul>
        </DetailPanel>
      ) : null}
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyTitle="No sorting history"
        emptyDescription="Post a sorting batch after receiving mixed plastic."
      />
    </div>
  );
}
