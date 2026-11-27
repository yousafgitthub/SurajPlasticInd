import { useMemo, useState } from "react";
import { useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import type {
  DanaBatchDetail,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaRawLotOption,
} from "./danaProductionTypes";

type LineKey = string;

type InputLine = { key: LineKey; raw_lot_id: number | ""; qty_kg: number };
type OutputLine = { key: LineKey; category_id: number | ""; color: string; qty_kg: number };
type WasteLine = { key: LineKey; category_id: number | ""; qty_kg: number; note: string };

type Props = {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
};

function newKey() {
  return `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function goodCategories(categories: DanaCategoryOption[]) {
  return categories.filter((entry) => entry.createsDanaStock);
}

function scrapCategories(categories: DanaCategoryOption[]) {
  return categories.filter((entry) => entry.kind === "scrap");
}

export function ProductionFormMysql({ batch, rawLots, halls, machines, categories }: Props) {
  const toast = useToast();
  const locked = batch?.status === "posted" || batch?.status === "cancelled";
  const goods = goodCategories(categories);
  const scraps = scrapCategories(categories);

  const [inputs, setInputs] = useState<InputLine[]>(
    batch?.inputs.length
      ? batch.inputs.map((line) => ({ key: String(line.id), raw_lot_id: line.rawLotId, qty_kg: line.qtyKg }))
      : [{ key: newKey(), raw_lot_id: "", qty_kg: 0 }],
  );
  const [outputs, setOutputs] = useState<OutputLine[]>(
    batch?.outputs.length
      ? batch.outputs.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          color: line.color,
          qty_kg: line.qtyKg,
        }))
      : [{ key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: 0 }],
  );
  const [wastes, setWastes] = useState<WasteLine[]>(
    batch?.wastes.length
      ? batch.wastes.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          qty_kg: line.qtyKg,
          note: line.note,
        }))
      : [{ key: newKey(), category_id: scraps[0]?.id ?? "", qty_kg: 0, note: "" }],
  );
  const [confirmPost, setConfirmPost] = useState(false);

  const form = useForm({
    batch_date: batch?.date ?? todayIsoDate(),
    hall_id: batch?.hallId ? String(batch.hallId) : halls[0] ? String(halls[0].id) : "",
    machine_id: batch?.machineId ? String(batch.machineId) : "",
    operator: batch?.operator ?? "",
    shift: batch?.shift ?? "",
    notes: batch?.notes ?? "",
    post: false,
  });

  const hallMachines = machines.filter((machine) => String(machine.hallId) === form.data.hall_id);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const totals = useMemo(() => {
    const totalInputKg = inputs.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const totalGoodOutputKg = outputs.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const totalWasteKg = wastes.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    return {
      totalInputKg,
      totalGoodOutputKg,
      totalWasteKg,
      unaccountedKg: totalInputKg - totalGoodOutputKg - totalWasteKg,
    };
  }, [inputs, outputs, wastes]);

  const payloadLines = () => ({
    inputs: inputs
      .filter((line) => line.raw_lot_id && line.qty_kg > 0)
      .map((line) => ({ raw_lot_id: Number(line.raw_lot_id), qty_kg: line.qty_kg })),
    outputs: outputs
      .filter((line) => line.category_id && line.qty_kg > 0)
      .map((line) => ({ category_id: Number(line.category_id), color: line.color, qty_kg: line.qty_kg })),
    wastes: wastes
      .filter((line) => line.category_id && line.qty_kg > 0)
      .map((line) => ({ category_id: Number(line.category_id), qty_kg: line.qty_kg, note: line.note })),
  });

  const submit = (post: boolean) => {
    form.transform((data) => ({ ...data, ...payloadLines(), post }));
    const options = {
      onError: () => toast.push({ tone: "danger" as const, title: "Could not save batch" }),
    };
    if (batch) {
      form.put(`/dana/production/${batch.id}`, options);
    } else {
      form.post("/dana/production", options);
    }
  };

  return (
    <>
      <FormPage
        title={batch ? `Edit ${batch.number}` : "New Dana production"}
        description="Self-Waste Dana is good output. Scrap is separate. Leftover KG is unaccounted — not waste."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Production", href: "/dana/production" },
          { label: batch ? batch.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/dana/production/${batch?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/dana/production">Cancel</OutlineButton>
              <SecondaryButton type="button" disabled={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" disabled={form.processing} onClick={() => setConfirmPost(true)}>
                Post batch
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Batch header">
          <FormField
            id="prod-date"
            label="Production date"
            type="date"
            required
            disabled={locked}
            value={form.data.batch_date}
            onChange={(event) => form.setData("batch_date", event.target.value)}
          />
          <Field label="Hall" htmlFor="hall" required>
            <Select
              id="hall"
              value={form.data.hall_id}
              disabled={locked}
              onChange={(event) => {
                form.setData("hall_id", event.target.value);
                form.setData("machine_id", "");
              }}
            >
              <option value="">Select hall</option>
              {halls.map((hall) => (
                <option key={hall.id} value={hall.id}>
                  {hall.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Machine" htmlFor="machine" required>
            <Select
              id="machine"
              value={form.data.machine_id}
              disabled={locked}
              onChange={(event) => form.setData("machine_id", event.target.value)}
            >
              <option value="">Select machine</option>
              {hallMachines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.name}
                </option>
              ))}
            </Select>
          </Field>
          <FormField
            id="operator"
            label="Operator"
            required
            disabled={locked}
            value={form.data.operator}
            onChange={(event) => form.setData("operator", event.target.value)}
          />
          <FormField
            id="shift"
            label="Shift"
            disabled={locked}
            value={form.data.shift}
            placeholder="Optional"
            onChange={(event) => form.setData("shift", event.target.value)}
          />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="prod-notes">
              <Textarea
                id="prod-notes"
                disabled={locked}
                value={form.data.notes ?? ""}
                onChange={(event) => form.setData("notes", event.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Raw plastic inputs"
          description="Consumes available raw plastic lots when the batch is posted."
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setInputs((current) => [...current, { key: newKey(), raw_lot_id: "", qty_kg: 0 }])}>
                <Plus className="h-4 w-4" aria-hidden />
                Add input
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {rawLots.length === 0 ? (
              <p className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
                No raw plastic stock available. Post a receipt first.
              </p>
            ) : null}
            {inputs.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-8">
                  <Field label={`Input ${index + 1}`} htmlFor={`in-lot-${line.key}`} required>
                    <Select
                      id={`in-lot-${line.key}`}
                      value={line.raw_lot_id}
                      disabled={locked}
                      onChange={(event) =>
                        setInputs((current) =>
                          current.map((entry) =>
                            entry.key === line.key ? { ...entry, raw_lot_id: event.target.value ? Number(event.target.value) : "" } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">Select raw lot</option>
                      {rawLots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.categoryName} / {lot.color} · {lot.sortedState ?? "unsorted"} · {formatKg(lot.availableKg)} KG
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`in-qty-${line.key}`}
                    label="Consumed KG"
                    type="number"
                    min="0"
                    step="0.001"
                    required
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setInputs((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: Number(event.target.value) || 0 } : entry,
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
                    onClick={() => setInputs((current) => current.filter((entry) => entry.key !== line.key))}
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
          description="Washing Dana and Self-Waste Dana. Scrap does not belong here."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() =>
                  setOutputs((current) => [
                    ...current,
                    { key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: 0 },
                  ])
                }
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add output
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {outputs.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Output ${index + 1}`} htmlFor={`out-cat-${line.key}`} required>
                    <Select
                      id={`out-cat-${line.key}`}
                      value={line.category_id}
                      disabled={locked}
                      onChange={(event) => {
                        const category = categories.find((entry) => String(entry.id) === event.target.value);
                        setOutputs((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  category_id: event.target.value ? Number(event.target.value) : "",
                                  color: category?.defaultColor ?? entry.color,
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      <option value="">Select Dana type</option>
                      {goods.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-4">
                  <FormField
                    id={`out-color-${line.key}`}
                    label="Color"
                    disabled={locked}
                    value={line.color}
                    onChange={(event) =>
                      setOutputs((current) =>
                        current.map((entry) => (entry.key === line.key ? { ...entry, color: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`out-qty-${line.key}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setOutputs((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || outputs.length === 1}
                    aria-label={`Remove output ${index + 1}`}
                    onClick={() => setOutputs((current) => current.filter((entry) => entry.key !== line.key))}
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
          description="Scrap is recorded on the batch only. It is not Dana inventory and not unaccounted KG."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() =>
                  setWastes((current) => [...current, { key: newKey(), category_id: scraps[0]?.id ?? "", qty_kg: 0, note: "" }])
                }
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add scrap
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {wastes.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Scrap ${index + 1}`} htmlFor={`w-cat-${line.key}`}>
                    <Select
                      id={`w-cat-${line.key}`}
                      value={line.category_id}
                      disabled={locked}
                      onChange={(event) =>
                        setWastes((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? { ...entry, category_id: event.target.value ? Number(event.target.value) : "" }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="">Select scrap type</option>
                      {scraps.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`w-qty-${line.key}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setWastes((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-4">
                  <FormField
                    id={`w-note-${line.key}`}
                    label="Note"
                    disabled={locked}
                    value={line.note}
                    onChange={(event) =>
                      setWastes((current) =>
                        current.map((entry) => (entry.key === line.key ? { ...entry, note: event.target.value } : entry)),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked}
                    aria-label={`Remove scrap ${index + 1}`}
                    onClick={() => setWastes((current) => current.filter((entry) => entry.key !== line.key))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-4">
          <p className="text-sm">
            Input <span className="block font-semibold tabular-nums">{formatKg(totals.totalInputKg)} KG</span>
          </p>
          <p className="text-sm">
            Good Dana <span className="block font-semibold tabular-nums">{formatKg(totals.totalGoodOutputKg)} KG</span>
          </p>
          <p className="text-sm">
            Scrap <span className="block font-semibold tabular-nums">{formatKg(totals.totalWasteKg)} KG</span>
          </p>
          <p className="text-sm">
            Unaccounted <span className="block font-semibold tabular-nums">{formatKg(totals.unaccountedKg)} KG</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this Dana batch?"
        description={`This will consume ${formatKg(totals.totalInputKg)} KG of raw plastic and add ${formatKg(totals.totalGoodOutputKg)} KG of Dana stock. Unaccounted ${formatKg(totals.unaccountedKg)} KG stays on the batch.`}
        confirmLabel="Post batch"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
      />
    </>
  );
}
