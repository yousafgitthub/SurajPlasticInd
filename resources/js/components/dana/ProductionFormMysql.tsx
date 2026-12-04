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
  Textarea,
  useToast,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { QuickAddColorModal } from "@/components/masters/QuickAddColorModal";
import { QuickAddDanaCategoryModal } from "@/components/masters/QuickAddDanaCategoryModal";
import {
  ErpLineTableWrap,
  ErpLineThead,
  ErpLineTh,
  ErpLineTbody,
  ErpLineTr,
  ErpLineTd,
} from "@/components/patterns/ErpLineTable";
import type {
  DanaBatchDetail,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaMaterialColorOption,
  DanaRawLotOption,
} from "./danaProductionTypes";

type LineKey = string;

type InputLine = { key: LineKey; raw_lot_id: number | ""; qty_kg: number };
type OutputLine = { key: LineKey; category_id: number | ""; color: string; qty_kg: number };
type WasteLine = { key: LineKey; category_id: number | ""; qty_kg: number; note: string };

type DanaCategoryModalTarget = { lineKey: string; purpose: "good" | "scrap" };

type Props = {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
  colors: DanaMaterialColorOption[];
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

function colorSelectValue(colorName: string, colors: DanaMaterialColorOption[]) {
  const match = colors.find((entry) => entry.name === colorName);
  return match ? String(match.id) : "";
}

export function ProductionFormMysql({ batch, rawLots, halls, machines, categories, colors }: Props) {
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
  const [danaCategoryModal, setDanaCategoryModal] = useState<DanaCategoryModalTarget | null>(null);
  const [colorModalLineKey, setColorModalLineKey] = useState<string | null>(null);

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
          layout="stack"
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
          <>
            {rawLots.length === 0 ? (
              <p className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]">
                No raw plastic stock available. Post a receipt first.
              </p>
            ) : null}
            <ErpLineTableWrap minWidth="40rem">
              <ErpLineThead>
                <tr>
                  <ErpLineTh>Raw lot</ErpLineTh>
                  <ErpLineTh>Consumed KG</ErpLineTh>
                  <ErpLineTh align="center">Actions</ErpLineTh>
                </tr>
              </ErpLineThead>
              <ErpLineTbody>
                {inputs.map((line, index) => (
                  <ErpLineTr key={line.key}>
                    <ErpLineTd label={`Input ${index + 1} · Raw lot`}>
                      <Select
                        id={`in-lot-${line.key}`}
                        className="w-full"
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
                    </ErpLineTd>
                    <ErpLineTd label="Consumed KG">
                      <Input
                        id={`in-qty-${line.key}`}
                        type="number"
                        min={0}
                        step="0.001"
                        className="w-full md:max-w-[8rem]"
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
          </>
        </FormSection>

        <FormSection
          layout="stack"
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
          <ErpLineTableWrap minWidth="48rem">
            <ErpLineThead>
              <tr>
                <ErpLineTh>Data type</ErpLineTh>
                <ErpLineTh>Color</ErpLineTh>
                <ErpLineTh>KG</ErpLineTh>
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {outputs.map((line, index) => (
                <ErpLineTr key={line.key}>
                  <ErpLineTd label={`Output ${index + 1} · Data type`}>
                    <div className="flex gap-2">
                      <Select
                        id={`out-cat-${line.key}`}
                        className="min-w-0 flex-1"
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
                        <option value="">Select data type</option>
                        {goods.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </Select>
                      <OutlineButton
                        type="button"
                        className="shrink-0"
                        disabled={locked}
                        title="Add Data Type"
                        aria-label="Add Data Type"
                        onClick={() => setDanaCategoryModal({ lineKey: line.key, purpose: "good" })}
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                      </OutlineButton>
                    </div>
                  </ErpLineTd>
                  <ErpLineTd label="Color">
                    <div className="flex gap-2">
                      <Select
                        id={`out-color-${line.key}`}
                        className="min-w-0 flex-1"
                        value={colorSelectValue(line.color, colors)}
                        disabled={locked}
                        onChange={(event) => {
                          const color = colors.find((entry) => String(entry.id) === event.target.value);
                          setOutputs((current) =>
                            current.map((entry) =>
                              entry.key === line.key ? { ...entry, color: color?.name ?? "" } : entry,
                            ),
                          );
                        }}
                      >
                        <option value="">Select color</option>
                        {colors.map((color) => (
                          <option key={color.id} value={color.id}>
                            {color.name}
                          </option>
                        ))}
                      </Select>
                      <OutlineButton
                        type="button"
                        className="shrink-0"
                        disabled={locked}
                        title="Add Color"
                        aria-label="Add Color"
                        onClick={() => setColorModalLineKey(line.key)}
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                      </OutlineButton>
                    </div>
                  </ErpLineTd>
                  <ErpLineTd label="KG">
                    <Input
                      id={`out-qty-${line.key}`}
                      type="number"
                      min={0}
                      step="0.001"
                      className="w-full md:max-w-[8rem]"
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
                  </ErpLineTd>
                  <ErpLineTd label="Actions" align="center">
                    <OutlineButton
                      type="button"
                      size="sm"
                      disabled={locked || outputs.length === 1}
                      aria-label={`Remove output ${index + 1}`}
                      onClick={() => setOutputs((current) => current.filter((entry) => entry.key !== line.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </ErpLineTd>
                </ErpLineTr>
              ))}
            </ErpLineTbody>
          </ErpLineTableWrap>
        </FormSection>

        <FormSection
          layout="stack"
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
          <ErpLineTableWrap minWidth="48rem">
            <ErpLineThead>
              <tr>
                <ErpLineTh>Scrap / waste type</ErpLineTh>
                <ErpLineTh>KG</ErpLineTh>
                <ErpLineTh>Note</ErpLineTh>
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {wastes.map((line, index) => (
                <ErpLineTr key={line.key}>
                  <ErpLineTd label={`Scrap ${index + 1} · Type`}>
                    <div className="flex gap-2">
                      <Select
                        id={`w-cat-${line.key}`}
                        className="min-w-0 flex-1"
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
                      <OutlineButton
                        type="button"
                        className="shrink-0"
                        disabled={locked}
                        title="Add Scrap Type"
                        aria-label="Add Scrap Type"
                        onClick={() => setDanaCategoryModal({ lineKey: line.key, purpose: "scrap" })}
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                      </OutlineButton>
                    </div>
                  </ErpLineTd>
                  <ErpLineTd label="KG">
                    <Input
                      id={`w-qty-${line.key}`}
                      type="number"
                      min={0}
                      step="0.001"
                      className="w-full md:max-w-[8rem]"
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
                  </ErpLineTd>
                  <ErpLineTd label="Note">
                    <Input
                      id={`w-note-${line.key}`}
                      disabled={locked}
                      value={line.note}
                      onChange={(event) =>
                        setWastes((current) =>
                          current.map((entry) => (entry.key === line.key ? { ...entry, note: event.target.value } : entry)),
                        )
                      }
                    />
                  </ErpLineTd>
                  <ErpLineTd label="Actions" align="center">
                    <OutlineButton
                      type="button"
                      size="sm"
                      disabled={locked}
                      aria-label={`Remove scrap ${index + 1}`}
                      onClick={() => setWastes((current) => current.filter((entry) => entry.key !== line.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </ErpLineTd>
                </ErpLineTr>
              ))}
            </ErpLineTbody>
          </ErpLineTableWrap>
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

      <QuickAddDanaCategoryModal
        open={danaCategoryModal !== null}
        purpose={danaCategoryModal?.purpose ?? "good"}
        inertiaOnly={["categories", "flash"]}
        onClose={() => setDanaCategoryModal(null)}
        onCreated={(id, nextCategories) => {
          const target = danaCategoryModal;
          setDanaCategoryModal(null);
          if (!target) return;
          const palette = nextCategories ?? categories;
          const created = palette.find((entry) => entry.id === id);
          if (target.purpose === "good") {
            setOutputs((current) =>
              current.map((entry) =>
                entry.key === target.lineKey
                  ? {
                      ...entry,
                      category_id: id,
                      color: created?.defaultColor ?? entry.color,
                    }
                  : entry,
              ),
            );
            toast.push({ tone: "success", title: "Data type added" });
          } else {
            setWastes((current) =>
              current.map((entry) => (entry.key === target.lineKey ? { ...entry, category_id: id } : entry)),
            );
            toast.push({ tone: "success", title: "Scrap type added" });
          }
        }}
      />

      <QuickAddColorModal
        open={colorModalLineKey !== null}
        inertiaOnly={["colors", "flash"]}
        onClose={() => setColorModalLineKey(null)}
        onCreated={(id, nextColors) => {
          const lineKey = colorModalLineKey;
          setColorModalLineKey(null);
          if (!lineKey) return;
          const palette = nextColors ?? colors;
          const created = palette.find((entry) => entry.id === id);
          setOutputs((current) =>
            current.map((entry) =>
              entry.key === lineKey ? { ...entry, color: created?.name ?? entry.color } : entry,
            ),
          );
          toast.push({ tone: "success", title: "Color added" });
        }}
      />
    </>
  );
}
