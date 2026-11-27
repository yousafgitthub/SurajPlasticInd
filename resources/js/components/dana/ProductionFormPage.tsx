"use client";

import { useMemo, useState } from "react";
import { useAppRouter as useRouter } from "@/lib/inertia-navigation";
import { Plus, Trash2 } from "lucide-react";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  Input,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  blankProductionInput,
  blankProductionOutput,
  blankProductionWaste,
  exampleDashboardOutputs,
  goodDanaCategories,
  productionTotals,
  scrapDanaCategories,
} from "@/dana/utils";
import type { DanaProductionInput, DanaProductionOutput, DanaProductionWaste } from "@/dana/types";
import { formatKg } from "@/lib/format";
import { categoryName, todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

type ProductionFormPageProps = {
  batchId?: string;
};

export function ProductionFormPage({ batchId }: ProductionFormPageProps) {
  const router = useRouter();
  const toast = useToast();
  const { state, saveDanaProduction, danaBatchById, lotById, persistenceNote } = useFactoryStore();
  const existing = batchId ? danaBatchById(batchId) : undefined;

  const rawLots = state.lots.filter((lot) => lot.availableKg > 0.0005 || existing?.inputs.some((line) => line.rawLotId === lot.id));

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [hallId, setHallId] = useState(existing?.hallId ?? state.halls[0]?.id ?? "");
  const [machineId, setMachineId] = useState(existing?.machineId ?? "");
  const [operator, setOperator] = useState(existing?.operator ?? "");
  const [shift, setShift] = useState(existing?.shift ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [inputs, setInputs] = useState<DanaProductionInput[]>(
    existing?.inputs?.length ? existing.inputs : [blankProductionInput()],
  );
  const [outputs, setOutputs] = useState<DanaProductionOutput[]>(
    existing?.outputs?.length ? existing.outputs : [blankProductionOutput(state.danaCategories)],
  );
  const [wastes, setWastes] = useState<DanaProductionWaste[]>(
    existing?.wastes?.length ? existing.wastes : [blankProductionWaste(state.danaCategories)],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);

  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const machines = state.machines.filter((machine) => machine.hallId === hallId && machine.active);
  const totals = useMemo(() => productionTotals(inputs, outputs, wastes), [inputs, outputs, wastes]);

  const availableFor = (lotId: string) => {
    const lot = lotById(lotId);
    if (!lot) return 0;
    if (existing?.status === "posted") {
      const prior = existing.inputs.filter((line) => line.rawLotId === lotId).reduce((sum, line) => sum + line.qtyKg, 0);
      return lot.availableKg + prior;
    }
    return lot.availableKg;
  };

  const applyExample = () => {
    const feed = rawLots.filter((lot) => lot.sortedState === "sorted").slice(0, 2);
    if (!feed.length) {
      toast.push({ tone: "warning", title: "No sorted raw stock", description: "Need sorted raw plastic lots for the 1,000 KG example." });
      return;
    }
    const white = feed.find((lot) => lot.color.toLowerCase().includes("white")) ?? feed[0];
    const colorful = feed.find((lot) => lot.id !== white.id) ?? feed[0];
    const whiteQty = Math.min(availableFor(white.id), 500);
    const colorfulQty = Math.min(availableFor(colorful.id), 500);
    const total = whiteQty + (colorful.id === white.id ? 0 : colorfulQty);
    if (total < 1000 && colorful.id !== white.id) {
      // still fill what we can toward the example shape
    }
    setInputs(
      colorful.id === white.id
        ? [{ id: "ex_in1", rawLotId: white.id, qtyKg: Math.min(availableFor(white.id), 1000) }]
        : [
            { id: "ex_in1", rawLotId: white.id, qtyKg: whiteQty },
            { id: "ex_in2", rawLotId: colorful.id, qtyKg: colorfulQty },
          ],
    );
    const split = exampleDashboardOutputs(state.danaCategories);
    setOutputs(split.outputs);
    setWastes(split.wastes);
    setOperator((value) => value || "Demo operator");
    if (!machineId && machines[0]) setMachineId(machines[0].id);
  };

  const persist = (status: "draft" | "posted") => {
    const result = saveDanaProduction({
      id: existing?.id,
      date,
      hallId,
      machineId,
      operator,
      shift,
      notes,
      inputs,
      outputs,
      wastes,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save batch", description: result.errors[0] });
      return;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Dana batch posted" : "Draft saved",
      description: `${result.batch.number}. Unaccounted ${formatKg(result.batch.unaccountedKg)} KG kept separate. ${persistenceNote}`,
    });
    router.push(`/dana/production/${result.batch.id}`);
  };

  if (batchId && !existing) {
    return (
      <FormPage
        title="Batch not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Production", href: "/dana/production" },
          { label: "Missing" },
        ]}
      >
        <OutlineButton href="/dana/production">Back to list</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New Dana production"}
        description="Self-Waste Dana is good output. Scrap is separate. Any leftover KG is unaccounted — not waste."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Production", href: "/dana/production" },
          { label: existing ? existing.number : "New" },
        ]}
        errorSummary={
          errors.length ? (
            <ul className="list-disc space-y-1 pl-5">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null
        }
        footer={
          locked ? (
            <OutlineButton href={`/dana/production/${existing?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/dana/production">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>
                Post batch
              </PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        {locked ? (
          <p className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
            This batch is {existing?.status}. Cancel from detail if you need a correction.
          </p>
        ) : null}

        <FormSection
          title="Batch header"
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={applyExample}>
                Fill 1000→300/400/100/180 (+20 unaccounted)
              </OutlineButton>
            )
          }
        >
          <FormField id="prod-date" label="Production date" type="date" required value={date} disabled={locked} onChange={(event) => setDate(event.target.value)} />
          <Field label="Hall" htmlFor="hall" required>
            <Select
              id="hall"
              value={hallId}
              disabled={locked}
              onChange={(event) => {
                setHallId(event.target.value);
                setMachineId("");
              }}
            >
              <option value="">Select hall</option>
              {state.halls
                .filter((hall) => hall.active)
                .map((hall) => (
                  <option key={hall.id} value={hall.id}>
                    {hall.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Machine" htmlFor="machine" required>
            <Select id="machine" value={machineId} disabled={locked} onChange={(event) => setMachineId(event.target.value)}>
              <option value="">Select machine</option>
              {machines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.name}
                </option>
              ))}
            </Select>
          </Field>
          <FormField id="operator" label="Operator" required value={operator} disabled={locked} onChange={(event) => setOperator(event.target.value)} />
          <FormField id="shift" label="Shift" value={shift} disabled={locked} onChange={(event) => setShift(event.target.value)} placeholder="Optional" />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="prod-notes">
              <Textarea id="prod-notes" value={notes} disabled={locked} onChange={(event) => setNotes(event.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Raw plastic inputs"
          description="Consumes available raw plastic lots. Multiple lines allowed."
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setInputs((current) => [...current, blankProductionInput()])}>
                <Plus className="h-4 w-4" aria-hidden />
                Add input
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {!rawLots.length ? (
              <p className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
                No raw plastic stock available. Post a receipt (and sort mixed loads) first.
              </p>
            ) : null}
            {inputs.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-8">
                  <Field label={`Input ${index + 1}`} htmlFor={`in-lot-${line.id}`} required>
                    <Select
                      id={`in-lot-${line.id}`}
                      value={line.rawLotId}
                      disabled={locked}
                      onChange={(event) =>
                        setInputs((current) =>
                          current.map((entry) => (entry.id === line.id ? { ...entry, rawLotId: event.target.value } : entry)),
                        )
                      }
                    >
                      <option value="">Select raw lot</option>
                      {rawLots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {categoryName(state.categories, lot.categoryId)} / {lot.color} · {lot.sortedState} · avail{" "}
                          {formatKg(availableFor(lot.id))} KG
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`in-qty-${line.id}`}
                    label="Consumed KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    disabled={locked}
                    value={line.qtyKg || ""}
                    onChange={(event) =>
                      setInputs((current) =>
                        current.map((entry) =>
                          entry.id === line.id ? { ...entry, qtyKg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || inputs.length === 1}
                    aria-label={`Remove input ${index + 1}`}
                    onClick={() => setInputs((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection
          title="Good Dana outputs"
          description="Washing Dana White/Colorful and Self-Waste Dana. Scrap does not belong here."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setOutputs((current) => [...current, blankProductionOutput(state.danaCategories)])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add output
              </OutlineButton>
            )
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
                      disabled={locked}
                      onChange={(event) => {
                        const category = state.danaCategories.find((entry) => entry.id === event.target.value);
                        setOutputs((current) =>
                          current.map((entry) =>
                            entry.id === line.id
                              ? {
                                  ...entry,
                                  categoryId: event.target.value,
                                  color: category?.defaultColor ?? entry.color,
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      {goodDanaCategories(state.danaCategories).map((category) => (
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
                    disabled={locked}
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
                    label="Produced KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    disabled={locked}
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
                    disabled={locked || outputs.length === 1}
                    onClick={() => setOutputs((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection
          title="Scrap / waste"
          description="Machine scrap only. Do not put Self-Waste Dana here."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setWastes((current) => [...current, blankProductionWaste(state.danaCategories)])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add scrap line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {wastes.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Scrap ${index + 1}`} htmlFor={`waste-cat-${line.id}`} required>
                    <Select
                      id={`waste-cat-${line.id}`}
                      value={line.categoryId}
                      disabled={locked}
                      onChange={(event) =>
                        setWastes((current) =>
                          current.map((entry) =>
                            entry.id === line.id ? { ...entry, categoryId: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      {scrapDanaCategories(state.danaCategories).map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`waste-qty-${line.id}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    disabled={locked}
                    value={line.qtyKg || ""}
                    onChange={(event) =>
                      setWastes((current) =>
                        current.map((entry) =>
                          entry.id === line.id ? { ...entry, qtyKg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`waste-note-${line.id}`}
                    label="Note"
                    disabled={locked}
                    value={line.note}
                    onChange={(event) =>
                      setWastes((current) =>
                        current.map((entry) => (entry.id === line.id ? { ...entry, note: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-2">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked}
                    onClick={() => setWastes((current) => current.filter((entry) => entry.id !== line.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Reconciliation">
          <Field label="Total input KG" htmlFor="sum-in">
            <Input id="sum-in" readOnly value={formatKg(totals.totalInputKg)} />
          </Field>
          <Field label="Good Dana KG" htmlFor="sum-good">
            <Input id="sum-good" readOnly value={formatKg(totals.totalGoodOutputKg)} />
          </Field>
          <Field label="Scrap KG" htmlFor="sum-scrap">
            <Input id="sum-scrap" readOnly value={formatKg(totals.totalWasteKg)} />
          </Field>
          <Field label="Unaccounted KG" htmlFor="sum-gap" hint="Shown separately. Never posted as waste.">
            <Input id="sum-gap" readOnly value={formatKg(totals.unaccountedKg)} />
          </Field>
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this Dana batch?"
        description={`Raw plastic will decrease and manufactured Dana will increase. Unaccounted ${formatKg(totals.unaccountedKg)} KG stays visible and is not turned into scrap.`}
        confirmLabel="Post batch"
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
