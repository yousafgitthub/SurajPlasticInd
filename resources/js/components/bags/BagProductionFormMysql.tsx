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
  SelectWithAdd,
  useToast,
} from "@/components/ui";
import { QuickAddHallModal } from "@/components/masters/QuickAddHallModal";
import { QuickAddMachineModal } from "@/components/masters/QuickAddMachineModal";
import { QuickAddOperatorModal } from "@/components/masters/QuickAddOperatorModal";
import { QuickAddProductModal } from "@/components/masters/QuickAddProductModal";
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
  BagOperatorOption,
  BagProductOption,
} from "./bagProductionTypes";

type LineKey = string;
type InputLine = { key: LineKey; group_key: string; qty_kg: number | string };

type Props = {
  batch: BagBatchDetail | null;
  danaLots: BagDanaLotOption[];
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
  operators?: BagOperatorOption[];
};

function newKey() {
  return `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function groupedInputLines(batch: BagBatchDetail | null): InputLine[] {
  if (!batch?.inputs.length) {
    return [{ key: newKey(), group_key: "", qty_kg: "" }];
  }
  const grouped = new Map<string, number>();
  for (const line of batch.inputs) {
    const key = line.groupKey || `${line.categoryId ?? ""}|${(line.color ?? "").toLowerCase()}`;
    grouped.set(key, (grouped.get(key) ?? 0) + line.qtyKg);
  }
  return [...grouped.entries()].map(([group_key, qty_kg]) => ({
    key: newKey(),
    group_key,
    qty_kg,
  }));
}

export function BagProductionFormMysql({ batch, danaLots, products, halls, machines, operators = [] }: Props) {
  const toast = useToast();
  const locked = batch?.status === "posted" || batch?.status === "cancelled";
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [hallModalOpen, setHallModalOpen] = useState(false);
  const [machineModalOpen, setMachineModalOpen] = useState(false);
  const [operatorModalOpen, setOperatorModalOpen] = useState(false);
  const [inputs, setInputs] = useState<InputLine[]>(groupedInputLines(batch));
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

  const hallMachines = machines.filter((machine) => String(machine.hallId) === form.data.hall_id);
  const operatorMissing =
    Boolean(form.data.operator) && !operators.some((entry) => entry.name === form.data.operator);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const totals = useMemo(() => {
    const totalDanaKg = roundKg(inputs.reduce((sum, line) => sum + parseNumericInput(line.qty_kg), 0));
    const finished = roundKg(parseNumericInput(finishedKg));
    const wasteKg = roundKg(Math.max(0, totalDanaKg - finished));
    return {
      totalDanaKg,
      finishedKg: finished,
      wasteKg,
      differenceKg: roundKg(finished - totalDanaKg),
    };
  }, [inputs, finishedKg]);

  const payloadLines = () => ({
    inputs: inputs
      .filter((line) => line.group_key && parseNumericInput(line.qty_kg) > 0)
      .map((line) => {
        const group = danaLots.find((entry) => entry.key === line.group_key);
        return {
          category_id: group?.categoryId,
          color: group?.color ?? "",
          qty_kg: parseNumericInput(line.qty_kg),
        };
      }),
  });

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      finished_kg: parseNumericInput(finishedKg),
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
        description="Enter Dana consumed and the actual finished bag KG. Finished weight may be greater than Dana consumed. Waste is calculated and is not waste stock."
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
            <SelectWithAdd addLabel="Add product" disabled={locked} onAdd={() => setProductModalOpen(true)}>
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
            </SelectWithAdd>
          </Field>
          <Field label="Hall" htmlFor="hall" required>
            <SelectWithAdd addLabel="Add production hall" disabled={locked} onAdd={() => setHallModalOpen(true)}>
              <Select
                id="hall"
                className="min-w-0 w-full"
                value={form.data.hall_id}
                disabled={locked}
                onChange={(event) => {
                  form.setData({
                    ...form.data,
                    hall_id: event.target.value,
                    machine_id: "",
                  });
                }}
              >
                {halls.length === 0 ? <option value="">No halls</option> : null}
                {halls.map((hall) => (
                  <option key={hall.id} value={String(hall.id)}>
                    {hall.name}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
          <Field label="Machine" htmlFor="machine" required>
            <SelectWithAdd addLabel="Add machine" disabled={locked} onAdd={() => setMachineModalOpen(true)}>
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
            </SelectWithAdd>
          </Field>
          <Field label="Worker / operator" htmlFor="operator" required>
            <SelectWithAdd addLabel="Add worker" disabled={locked} onAdd={() => setOperatorModalOpen(true)}>
              <Select
                id="operator"
                className="min-w-0 w-full"
                value={form.data.operator}
                disabled={locked}
                onChange={(event) => form.setData("operator", event.target.value)}
              >
                <option value="">Select worker</option>
                {operatorMissing ? <option value={form.data.operator}>{form.data.operator}</option> : null}
                {operators.map((operator) => (
                  <option key={operator.id} value={operator.name}>
                    {operator.name}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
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
                onClick={() => setInputs((current) => [...current, { key: newKey(), group_key: "", qty_kg: "" }])}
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
                <ErpLineTh>Dana type</ErpLineTh>
                <ErpLineTh>Consumed KG</ErpLineTh>
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {inputs.map((line, index) => (
                <ErpLineTr key={line.key}>
                  <ErpLineTd label={`Input ${index + 1} · Dana type`}>
                    <Select
                      id={`in-lot-${line.key}`}
                      className="min-w-0 w-full"
                      value={line.group_key}
                      disabled={locked}
                      onChange={(event) =>
                        setInputs((current) =>
                          current.map((entry) =>
                            entry.key === line.key ? { ...entry, group_key: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">Select Dana type</option>
                      {danaLots.map((lot) => (
                        <option key={lot.key} value={lot.key}>
                          {lot.categoryName} / {lot.color} · {formatKg(lot.availableKg)} KG available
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

        <FormSection title="Output quantities" description="Finished bag KG is weighed and typed in. Waste is max(0, Dana consumed − finished). Surplus finished is valid.">
          <Field label="Dana consumed KG" htmlFor="dana-consumed">
            <p id="dana-consumed" className="flex h-10 items-center font-semibold tabular-nums">
              {formatKg(totals.totalDanaKg)} KG
            </p>
          </Field>
          <FormField
            id="finished-kg"
            label="Finished bags produced KG"
            type="text"
            inputMode="decimal"
            min="0"
            step="0.001"
            required
            disabled={locked}
            value={finishedKg}
            onChange={(event) => setFinishedKg(event.target.value)}
          />
          <Field label="Production difference KG" htmlFor="difference-kg">
            <p id="difference-kg" className="flex h-10 items-center font-semibold tabular-nums">
              {formatKg(totals.differenceKg)} KG
            </p>
          </Field>
          <Field label="Production waste KG" htmlFor="waste-kg">
            <p id="waste-kg" className="flex h-10 items-center font-semibold tabular-nums">
              {formatKg(totals.wasteKg)} KG
            </p>
          </Field>
        </FormSection>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this bag batch?"
        description={`This will consume ${formatKg(totals.totalDanaKg)} KG of Dana and add ${formatKg(totals.finishedKg)} KG of finished stock. Difference ${formatKg(totals.differenceKg)} KG. Waste ${formatKg(totals.wasteKg)} KG stays on the batch and is not waste stock.`}
        confirmLabel="Post batch"
        tone="primary"
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />

      <QuickAddProductModal
        open={productModalOpen}
        inertiaOnly={["products", "flash"]}
        onClose={() => setProductModalOpen(false)}
        onCreated={(id) => {
          setProductModalOpen(false);
          form.setData("product_id", String(id));
          toast.push({ tone: "success", title: "Product added" });
        }}
      />
      <QuickAddHallModal
        open={hallModalOpen}
        inertiaOnly={["halls", "flash"]}
        onClose={() => setHallModalOpen(false)}
        onCreated={(id) => {
          setHallModalOpen(false);
          form.setData({
            ...form.data,
            hall_id: String(id),
            machine_id: "",
          });
          toast.push({ tone: "success", title: "Production hall added" });
        }}
      />
      <QuickAddMachineModal
        open={machineModalOpen}
        halls={halls}
        hallId={form.data.hall_id}
        inertiaOnly={["machines", "flash"]}
        onClose={() => setMachineModalOpen(false)}
        onCreated={(id, hallId) => {
          setMachineModalOpen(false);
          form.setData({
            ...form.data,
            hall_id: String(hallId),
            machine_id: String(id),
          });
          toast.push({ tone: "success", title: "Machine added" });
        }}
      />
      <QuickAddOperatorModal
        open={operatorModalOpen}
        inertiaOnly={["operators", "flash"]}
        onClose={() => setOperatorModalOpen(false)}
        onCreated={(id, nextOperators) => {
          setOperatorModalOpen(false);
          const created = (nextOperators ?? operators).find((entry) => entry.id === id);
          if (created) {
            form.setData("operator", created.name);
          }
          toast.push({ tone: "success", title: "Worker added" });
        }}
      />
    </>
  );
}
