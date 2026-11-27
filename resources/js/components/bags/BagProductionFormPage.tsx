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
import { blankBagInput, bagProductionTotals, exampleBagSplit } from "@/bags/utils";
import type { BagProductionInput } from "@/bags/types";
import { danaCategoryName } from "@/dana/utils";
import { formatKg } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

type BagProductionFormPageProps = {
  batchId?: string;
};

export function BagProductionFormPage({ batchId }: BagProductionFormPageProps) {
  const router = useRouter();
  const toast = useToast();
  const { state, saveBagProduction, bagBatchById, persistenceNote } = useFactoryStore();
  const existing = batchId ? bagBatchById(batchId) : undefined;

  const danaLots = state.danaLots.filter(
    (lot) => lot.availableKg > 0.0005 || existing?.inputs.some((line) => line.danaLotId === lot.id),
  );

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [productId, setProductId] = useState(existing?.productId ?? state.bagProducts.find((p) => p.active)?.id ?? "");
  const [hallId, setHallId] = useState(existing?.hallId ?? state.halls[0]?.id ?? "");
  const [machineId, setMachineId] = useState(existing?.machineId ?? "");
  const [operator, setOperator] = useState(existing?.operator ?? "");
  const [shift, setShift] = useState(existing?.shift ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [inputs, setInputs] = useState<BagProductionInput[]>(
    existing?.inputs?.length ? existing.inputs : [blankBagInput()],
  );
  const [finishedKg, setFinishedKg] = useState(String(existing?.finishedKg ?? ""));
  const [wasteKg, setWasteKg] = useState(String(existing?.wasteKg ?? 0));
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);

  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const machines = state.machines.filter((machine) => machine.hallId === hallId && machine.active);
  const totals = useMemo(
    () => bagProductionTotals(inputs, Number(finishedKg) || 0, Number(wasteKg) || 0),
    [inputs, finishedKg, wasteKg],
  );

  const availableFor = (lotId: string) => {
    const lot = state.danaLots.find((entry) => entry.id === lotId);
    if (!lot) return 0;
    if (existing?.status === "posted") {
      const prior = existing.inputs.filter((line) => line.danaLotId === lotId).reduce((sum, line) => sum + line.qtyKg, 0);
      return lot.availableKg + prior;
    }
    return lot.availableKg;
  };

  const applyExample = () => {
    const white = danaLots.find((lot) => lot.categoryId === "dana_washing_white" && availableFor(lot.id) >= 70);
    const colorful = danaLots.find((lot) => lot.categoryId === "dana_washing_colorful" && availableFor(lot.id) >= 20);
    const selfWaste = danaLots.find((lot) => lot.categoryId === "dana_self_waste" && availableFor(lot.id) >= 10);
    const split = exampleBagSplit({
      white: white?.id,
      colorful: colorful?.id,
      selfWaste: selfWaste?.id,
    });
    if (!split) {
      toast.push({
        tone: "warning",
        title: "Not enough Dana stock",
        description: "Need ≥70 KG White, ≥20 KG Colorful, and ≥10 KG Self-Waste Dana for the example.",
      });
      return;
    }
    setInputs(split.inputs);
    setFinishedKg(String(split.finishedKg));
    setWasteKg(String(split.wasteKg));
    setOperator((value) => value || "Demo operator");
    if (!machineId) {
      const bagMachine = machines.find((machine) => machine.name.toLowerCase().includes("bag")) ?? machines[0];
      if (bagMachine) setMachineId(bagMachine.id);
    }
  };

  const persist = (status: "draft" | "posted") => {
    const result = saveBagProduction({
      id: existing?.id,
      date,
      productId,
      hallId,
      machineId,
      operator,
      shift,
      notes,
      inputs,
      finishedKg: Number(finishedKg) || 0,
      wasteKg: Number(wasteKg) || 0,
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
      title: status === "posted" ? "Bag batch posted" : "Draft saved",
      description: `${result.batch.number}. Dana reduced; finished stock increased. ${persistenceNote}`,
    });
    router.push(`/bags/production/${result.batch.id}`);
  };

  if (batchId && !existing) {
    return (
      <FormPage
        title="Batch not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Bag Production", href: "/bags/production" },
          { label: "Missing" },
        ]}
      >
        <OutlineButton href="/bags/production">Back to list</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New bag production"}
        description="Products come from configuration. Multiple Dana lots can feed one batch. Waste is recorded once and separately from finished KG."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Bag Production", href: "/bags/production" },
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
            <OutlineButton href={`/bags/production/${existing?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/bags/production">Cancel</OutlineButton>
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

        <FormSection
          title="Batch header"
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={applyExample}>
                Fill 70/20/10 → 95 finished / 5 waste
              </OutlineButton>
            )
          }
        >
          <FormField id="bag-date" label="Production date" type="date" required value={date} disabled={locked} onChange={(event) => setDate(event.target.value)} />
          <Field label="Product" htmlFor="product" required>
            <Select id="product" value={productId} disabled={locked} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Select product</option>
              {state.bagProducts
                .filter((product) => product.active)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
            </Select>
          </Field>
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
            <Field label="Notes" htmlFor="bag-notes">
              <Textarea id="bag-notes" value={notes} disabled={locked} onChange={(event) => setNotes(event.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Dana material inputs"
          description="Select Dana lots by type and color. Consumed KG must not exceed available stock."
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setInputs((current) => [...current, blankBagInput()])}>
                <Plus className="h-4 w-4" aria-hidden />
                Add Dana line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {!danaLots.length ? (
              <p className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
                No Dana stock available. Post Dana production or a Dana purchase first.
              </p>
            ) : null}
            {inputs.map((line, index) => {
              const lot = state.danaLots.find((entry) => entry.id === line.danaLotId);
              return (
                <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <Field label={`Dana ${index + 1}`} htmlFor={`dana-lot-${line.id}`} required>
                      <Select
                        id={`dana-lot-${line.id}`}
                        value={line.danaLotId}
                        disabled={locked}
                        onChange={(event) =>
                          setInputs((current) =>
                            current.map((entry) =>
                              entry.id === line.id ? { ...entry, danaLotId: event.target.value } : entry,
                            ),
                          )
                        }
                      >
                        <option value="">Select Dana lot</option>
                        {danaLots.map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {danaCategoryName(state.danaCategories, entry.categoryId)} / {entry.color} ·{" "}
                            {entry.source} · avail {formatKg(availableFor(entry.id))} KG
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {lot ? (
                      <p className="mt-1 text-xs text-brand-muted">
                        Type: {danaCategoryName(state.danaCategories, lot.categoryId)} · Color: {lot.color}
                      </p>
                    ) : null}
                  </div>
                  <div className="md:col-span-3">
                    <FormField
                      id={`dana-qty-${line.id}`}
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
                  <div className="flex items-end md:col-span-2">
                    <OutlineButton
                      type="button"
                      className="w-full"
                      disabled={locked || inputs.length === 1}
                      onClick={() => setInputs((current) => current.filter((entry) => entry.id !== line.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>

        <FormSection title="Finished output & waste">
          <FormField
            id="finished-kg"
            label="Finished production KG"
            type="number"
            min="0"
            step="0.001"
            required
            disabled={locked}
            value={finishedKg}
            onChange={(event) => setFinishedKg(event.target.value)}
          />
          <FormField
            id="waste-kg"
            label="Waste KG"
            type="number"
            min="0"
            step="0.001"
            disabled={locked}
            value={wasteKg}
            onChange={(event) => setWasteKg(event.target.value)}
            hint="Recorded once on the batch. Not added to finished stock."
          />
          <Field label="Total Dana consumed" htmlFor="sum-dana">
            <Input id="sum-dana" readOnly value={`${formatKg(totals.totalDanaKg)} KG`} />
          </Field>
          <Field label="Unaccounted KG" htmlFor="sum-gap" hint="Dana − finished − waste. Not auto-classified as waste.">
            <Input id="sum-gap" readOnly value={`${formatKg(totals.unaccountedKg)} KG`} />
          </Field>
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this bag batch?"
        description={`Dana stock will decrease by ${formatKg(totals.totalDanaKg)} KG and finished goods will increase by ${formatKg(totals.finishedKg)} KG.`}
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
