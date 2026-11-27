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
  BagBatchDetail,
  BagDanaLotOption,
  BagHallOption,
  BagMachineOption,
  BagProductOption,
} from "./bagProductionTypes";

type LineKey = string;
type InputLine = { key: LineKey; dana_lot_id: number | ""; qty_kg: number };

type Props = {
  batch: BagBatchDetail | null;
  danaLots: BagDanaLotOption[];
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
};

function newKey() {
  return `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function BagProductionFormMysql({ batch, danaLots, products, halls, machines }: Props) {
  const toast = useToast();
  const locked = batch?.status === "posted" || batch?.status === "cancelled";
  const [inputs, setInputs] = useState<InputLine[]>(
    batch?.inputs.length
      ? batch.inputs.map((line) => ({ key: String(line.id), dana_lot_id: line.danaLotId, qty_kg: line.qtyKg }))
      : [{ key: newKey(), dana_lot_id: "", qty_kg: 0 }],
  );
  const [confirmPost, setConfirmPost] = useState(false);

  const form = useForm({
    batch_date: batch?.date ?? todayIsoDate(),
    product_id: batch?.productId ? String(batch.productId) : products[0] ? String(products[0].id) : "",
    hall_id: batch?.hallId ? String(batch.hallId) : halls[0] ? String(halls[0].id) : "",
    machine_id: batch?.machineId ? String(batch.machineId) : "",
    operator: batch?.operator ?? "",
    shift: batch?.shift ?? "",
    notes: batch?.notes ?? "",
    finished_kg: batch?.finishedKg ?? 0,
    waste_kg: batch?.wasteKg ?? 0,
    post: false,
  });

  const hallMachines = machines.filter((machine) => String(machine.hallId) === form.data.hall_id);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const totals = useMemo(() => {
    const totalDanaKg = inputs.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const finishedKg = Number(form.data.finished_kg) || 0;
    const wasteKg = Number(form.data.waste_kg) || 0;
    return {
      totalDanaKg,
      finishedKg,
      wasteKg,
      unaccountedKg: totalDanaKg - finishedKg - wasteKg,
    };
  }, [inputs, form.data.finished_kg, form.data.waste_kg]);

  const payloadLines = () => ({
    inputs: inputs
      .filter((line) => line.dana_lot_id && line.qty_kg > 0)
      .map((line) => ({ dana_lot_id: Number(line.dana_lot_id), qty_kg: line.qty_kg })),
  });

  const submit = (post: boolean) => {
    form.transform((data) => ({ ...data, ...payloadLines(), post }));
    const options = {
      onError: () => toast.push({ tone: "danger" as const, title: "Could not save batch" }),
    };
    if (batch) {
      form.put(`/bags/production/${batch.id}`, options);
    } else {
      form.post("/bags/production", options);
    }
  };

  return (
    <>
      <FormPage
        title={batch ? `Edit ${batch.number}` : "New bag production"}
        description="Consume Dana lots and record finished bag KG. Waste and leftover KG stay on the batch and are not auto-classified as waste stock."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Bag Production", href: "/bags/production" },
          { label: batch ? batch.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/bags/production/${batch?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/bags/production">Cancel</OutlineButton>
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
            id="bag-date"
            label="Production date"
            type="date"
            required
            disabled={locked}
            value={form.data.batch_date}
            onChange={(event) => form.setData("batch_date", event.target.value)}
          />
          <Field label="Product" htmlFor="product" required>
            <Select
              id="product"
              value={form.data.product_id}
              disabled={locked}
              onChange={(event) => form.setData("product_id", event.target.value)}
            >
              <option value="">Select product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </Select>
          </Field>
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
            <Field label="Notes" htmlFor="bag-notes">
              <Textarea
                id="bag-notes"
                disabled={locked}
                value={form.data.notes ?? ""}
                onChange={(event) => form.setData("notes", event.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Dana inputs"
          description="Consumes available Dana lots when the batch is posted."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setInputs((current) => [...current, { key: newKey(), dana_lot_id: "", qty_kg: 0 }])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add input
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {danaLots.length === 0 ? (
              <p className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
                No Dana stock available. Post Dana production or a Dana purchase first.
              </p>
            ) : null}
            {inputs.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-8">
                  <Field label={`Input ${index + 1}`} htmlFor={`in-lot-${line.key}`} required>
                    <Select
                      id={`in-lot-${line.key}`}
                      value={line.dana_lot_id}
                      disabled={locked}
                      onChange={(event) =>
                        setInputs((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? { ...entry, dana_lot_id: event.target.value ? Number(event.target.value) : "" }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="">Select Dana lot</option>
                      {danaLots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.categoryName} / {lot.color} · {lot.source ?? "—"} · {formatKg(lot.availableKg)} KG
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

        <FormSection title="Output quantities" description="Finished KG becomes stock. Waste KG is recorded on this batch only.">
          <FormField
            id="finished-kg"
            label="Finished KG"
            type="number"
            min="0"
            step="0.001"
            required
            disabled={locked}
            value={form.data.finished_kg || ""}
            onChange={(event) => form.setData("finished_kg", Number(event.target.value) || 0)}
          />
          <FormField
            id="waste-kg"
            label="Waste KG"
            type="number"
            min="0"
            step="0.001"
            disabled={locked}
            value={form.data.waste_kg || ""}
            onChange={(event) => form.setData("waste_kg", Number(event.target.value) || 0)}
          />
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-4">
          <p className="text-sm">
            Dana consumed <span className="block font-semibold tabular-nums">{formatKg(totals.totalDanaKg)} KG</span>
          </p>
          <p className="text-sm">
            Finished <span className="block font-semibold tabular-nums">{formatKg(totals.finishedKg)} KG</span>
          </p>
          <p className="text-sm">
            Waste <span className="block font-semibold tabular-nums">{formatKg(totals.wasteKg)} KG</span>
          </p>
          <p className="text-sm">
            Unaccounted <span className="block font-semibold tabular-nums">{formatKg(totals.unaccountedKg)} KG</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this bag batch?"
        description={`This will consume ${formatKg(totals.totalDanaKg)} KG of Dana and add ${formatKg(totals.finishedKg)} KG of finished stock. Waste ${formatKg(totals.wasteKg)} KG and unaccounted ${formatKg(totals.unaccountedKg)} KG stay on the batch.`}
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
