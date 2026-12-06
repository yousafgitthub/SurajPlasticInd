import { useMemo, useState } from "react";
import { useForm } from "@inertiajs/react";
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
  useToast,
} from "@/components/ui";
import {
  ErpLineTableWrap,
  ErpLineThead,
  ErpLineTh,
  ErpLineTbody,
  ErpLineTr,
  ErpLineTd,
} from "@/components/patterns/ErpLineTable";
import { formatKg } from "@/lib/format";
import { parseNumericInput } from "@/lib/numericInput";
import { roundKg, todayIsoDate } from "@/rawPlastic/utils";
import type {
  BagBatchDetail,
  BagDanaLotOption,
  BagHallOption,
  BagMachineOption,
  BagProductOption,
} from "./bagProductionTypes";

type LineKey = string;
type InputLine = { key: LineKey; dana_lot_id: number | ""; qty_kg: number | string };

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
      : [{ key: newKey(), dana_lot_id: "", qty_kg: "" }],
  );
  const [confirmPost, setConfirmPost] = useState(false);

  const form = useForm({
    batch_date: batch?.date ?? todayIsoDate(),
    product_id: batch?.productId ? String(batch.productId) : products[0] ? String(products[0].id) : "",
    hall_id: batch?.hallId ? String(batch.hallId) : halls[0] ? String(halls[0].id) : "",
    machine_id: batch?.machineId ? String(batch.machineId) : "",
    operator: batch?.operator ?? "",
    shift: batch?.shift ?? "",
    post: false,
  });
  const [finishedKg, setFinishedKg] = useState(
    batch?.finishedKg != null && batch.finishedKg !== 0 ? String(batch.finishedKg) : "",
  );
  const [wasteKg, setWasteKg] = useState(batch?.wasteKg != null && batch.wasteKg !== 0 ? String(batch.wasteKg) : "");

  const hallMachines = machines.filter((machine) => String(machine.hallId) === form.data.hall_id);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const totals = useMemo(() => {
    const totalDanaKg = roundKg(inputs.reduce((sum, line) => sum + parseNumericInput(line.qty_kg), 0));
    const finished = roundKg(parseNumericInput(finishedKg));
    const waste = roundKg(parseNumericInput(wasteKg));
    return {
      totalDanaKg,
      finishedKg: finished,
      wasteKg: waste,
      unaccountedKg: roundKg(totalDanaKg - finished - waste),
    };
  }, [inputs, finishedKg, wasteKg]);

  const payloadLines = () => ({
    inputs: inputs
      .filter((line) => line.dana_lot_id && parseNumericInput(line.qty_kg) > 0)
      .map((line) => ({ dana_lot_id: Number(line.dana_lot_id), qty_kg: parseNumericInput(line.qty_kg) })),
  });

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      finished_kg: parseNumericInput(finishedKg),
      waste_kg: parseNumericInput(wasteKg),
      ...payloadLines(),
      post,
    }));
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
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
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
              className="min-w-0 w-full"
              value={form.data.product_id}
              disabled={locked}
              onChange={(event) => form.setData("product_id", event.target.value)}
            >
              <option value="">Select product</option>
              {products.map((product) => (
                <option key={product.id} value={String(product.id)}>
                  {product.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hall" htmlFor="hall" required>
            <Select
              id="hall"
              className="min-w-0 w-full"
              value={form.data.hall_id}
              disabled={locked}
              onChange={(event) => {
                form.setData("hall_id", event.target.value);
                form.setData("machine_id", "");
              }}
            >
              {halls.length === 0 ? <option value="">No halls</option> : null}
              {halls.map((hall) => (
                <option key={hall.id} value={String(hall.id)}>
                  {hall.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Machine" htmlFor="machine" required>
            <Select
              id="machine"
              className="min-w-0 w-full"
              value={form.data.machine_id}
              disabled={locked}
              onChange={(event) => form.setData("machine_id", event.target.value)}
            >
              <option value="">Select machine</option>
              {hallMachines.map((machine) => (
                <option key={machine.id} value={String(machine.id)}>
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
        </FormSection>

        <FormSection
          layout="stack"
          title="Dana inputs"
          description="Consumes available Dana lots when the batch is posted."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setInputs((current) => [...current, { key: newKey(), dana_lot_id: "", qty_kg: "" }])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add input
              </OutlineButton>
            )
          }
        >
          {danaLots.length === 0 ? (
            <p className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
              No Dana stock available. Post Dana production or a Dana purchase first.
            </p>
          ) : null}
          <ErpLineTableWrap minWidth="40rem">
            <ErpLineThead>
              <tr>
                <ErpLineTh>Dana lot</ErpLineTh>
                <ErpLineTh>Consumed KG</ErpLineTh>
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {inputs.map((line, index) => (
                <ErpLineTr key={line.key}>
                  <ErpLineTd label={`Input ${index + 1} · Dana lot`}>
                    <Select
                      id={`in-lot-${line.key}`}
                      className="min-w-0 w-full"
                      value={line.dana_lot_id === "" ? "" : String(line.dana_lot_id)}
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
                        <option key={lot.id} value={String(lot.id)}>
                          {lot.categoryName} / {lot.color} · {lot.source ?? "—"} · {formatKg(lot.availableKg)} KG
                        </option>
                      ))}
                    </Select>
                  </ErpLineTd>
                  <ErpLineTd label="Consumed KG">
                    <Input
                      id={`in-qty-${line.key}`}
                      type="text"
                      inputMode="decimal"
                      min={0}
                      step="0.001"
                      className="w-full md:max-w-[8rem]"
                      disabled={locked}
                      value={line.qty_kg || ""}
                      onChange={(event) =>
                        setInputs((current) =>
                          current.map((entry) =>
                            entry.key === line.key ? { ...entry, qty_kg: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </ErpLineTd>
                  <ErpLineTd label="Actions" align="center">
                    <OutlineButton
                      type="button"
                      size="sm"
                      disabled={locked || inputs.length === 1}
                      aria-label={`Remove input ${index + 1}`}
                      onClick={() => setInputs((current) => current.filter((entry) => entry.key !== line.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </ErpLineTd>
                </ErpLineTr>
              ))}
            </ErpLineTbody>
          </ErpLineTableWrap>
        </FormSection>

        <FormSection title="Output quantities" description="Finished KG becomes stock. Waste KG is recorded on this batch only.">
          <FormField
            id="finished-kg"
            label="Finished KG"
            type="text"
            inputMode="decimal"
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
            type="text"
            inputMode="decimal"
            min="0"
            step="0.001"
            disabled={locked}
            value={wasteKg}
            onChange={(event) => setWasteKg(event.target.value)}
          />
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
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
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />
    </>
  );
}
