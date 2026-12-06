import { useEffect, useMemo, useState } from "react";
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
import { formatKg } from "@/lib/format";
import { roundKg, todayIsoDate } from "@/rawPlastic/utils";
import { QuickAddColorModal } from "@/components/masters/QuickAddColorModal";
import { QuickAddDanaCategoryModal } from "@/components/masters/QuickAddDanaCategoryModal";
import { QuickAddHallModal } from "@/components/masters/QuickAddHallModal";
import { QuickAddOperatorModal } from "@/components/masters/QuickAddOperatorModal";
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
  DanaMaterialColorOption,
  DanaOperatorOption,
  DanaRawLotOption,
} from "./danaProductionTypes";

type LineKey = string;

type InputLine = { key: LineKey; group_key: string; qty_kg: number | string };
type OutputLine = { key: LineKey; category_id: number | ""; color: string; qty_kg: number | string };
type WasteLine = { key: LineKey; category_id: number | ""; qty_kg: number | string };

type DanaCategoryModalTarget = { lineKey: string; purpose: "good" | "scrap" };

type Props = {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  operators: DanaOperatorOption[];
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

function defaultHallId(halls: DanaHallOption[], batchHallId?: number) {
  if (batchHallId) return String(batchHallId);
  return halls[0] ? String(halls[0].id) : "";
}

function defaultOperatorId(operators: DanaOperatorOption[], operatorName?: string) {
  if (!operatorName) return "";
  const match = operators.find((entry) => entry.name === operatorName);
  return match ? String(match.id) : "";
}

function groupedInputLines(batch: DanaBatchDetail | null): InputLine[] {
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

export function ProductionFormMysql({ batch, rawLots, halls, operators, categories, colors }: Props) {
  const toast = useToast();
  const locked = batch?.status === "posted" || batch?.status === "cancelled";
  const goods = goodCategories(categories);
  const scraps = scrapCategories(categories);

  const [inputs, setInputs] = useState<InputLine[]>(groupedInputLines(batch));
  const [outputs, setOutputs] = useState<OutputLine[]>(
    batch?.outputs.length
      ? batch.outputs.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          color: line.color,
          qty_kg: line.qtyKg,
        }))
      : [{ key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: "" }],
  );
  const [wastes, setWastes] = useState<WasteLine[]>(
    batch?.wastes.length
      ? batch.wastes.map((line) => ({
          key: String(line.id),
          category_id: line.categoryId,
          qty_kg: line.qtyKg,
        }))
      : [{ key: newKey(), category_id: scraps[0]?.id ?? "", qty_kg: "" }],
  );
  const [confirmPost, setConfirmPost] = useState(false);
  const [danaCategoryModal, setDanaCategoryModal] = useState<DanaCategoryModalTarget | null>(null);
  const [colorModalLineKey, setColorModalLineKey] = useState<string | null>(null);
  const [hallModalOpen, setHallModalOpen] = useState(false);
  const [operatorModalOpen, setOperatorModalOpen] = useState(false);

  const form = useForm({
    batch_date: batch?.date ?? todayIsoDate(),
    hall_id: defaultHallId(halls, batch?.hallId),
    operator_id: defaultOperatorId(operators, batch?.operator),
    shift: batch?.shift ?? "",
    post: false,
  });

  const formError = (form.errors as Record<string, string | undefined>).form;
  const setFormData = form.setData;

  useEffect(() => {
    if (locked || form.data.hall_id || !halls[0]) return;
    setFormData("hall_id", String(halls[0].id));
  }, [form.data.hall_id, halls, locked, setFormData]);

  const totals = useMemo(() => {
    const totalInputKg = roundKg(inputs.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0));
    const totalGoodOutputKg = roundKg(outputs.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0));
    const totalWasteKg = roundKg(wastes.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0));
    return {
      totalInputKg,
      totalGoodOutputKg,
      totalWasteKg,
      unaccountedKg: roundKg(totalInputKg - totalGoodOutputKg - totalWasteKg),
    };
  }, [inputs, outputs, wastes]);

  const payloadLines = () => ({
    inputs: inputs
      .filter((line) => line.group_key && Number(line.qty_kg) > 0)
      .map((line) => {
        const group = rawLots.find((entry) => entry.key === line.group_key);
        return {
          category_id: group?.categoryId,
          color: group?.color ?? "",
          qty_kg: Number(line.qty_kg) || 0,
        };
      }),
    outputs: outputs
      .filter((line) => line.category_id && Number(line.qty_kg) > 0)
      .map((line) => ({ category_id: Number(line.category_id), color: line.color, qty_kg: Number(line.qty_kg) || 0 })),
    wastes: wastes
      .filter((line) => line.category_id && Number(line.qty_kg) > 0)
      .map((line) => ({ category_id: Number(line.category_id), qty_kg: Number(line.qty_kg) || 0 })),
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
            id="prod-date"
            label="Production date"
            type="date"
            required
            disabled={locked}
            value={form.data.batch_date}
            onChange={(event) => form.setData("batch_date", event.target.value)}
          />
          <Field label="Production Hall" htmlFor="hall" required>
            <SelectWithAdd addLabel="Add production hall" disabled={locked} onAdd={() => setHallModalOpen(true)}>
              <Select
                id="hall"
                value={form.data.hall_id}
                disabled={locked}
                onChange={(event) => form.setData("hall_id", event.target.value)}
              >
                {halls.length === 0 ? <option value="">No production halls</option> : null}
                {halls.map((hall) => (
                  <option key={hall.id} value={String(hall.id)}>
                    {hall.name}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
          <Field label="Operator" htmlFor="operator">
            <SelectWithAdd addLabel="Add operator" disabled={locked} onAdd={() => setOperatorModalOpen(true)}>
              <Select
                id="operator"
                value={form.data.operator_id}
                disabled={locked}
                onChange={(event) => form.setData("operator_id", event.target.value)}
              >
                <option value="">No operator</option>
                {operators.map((operator) => (
                  <option key={operator.id} value={String(operator.id)}>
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
          title="Raw plastic inputs"
          description="Same category and color are combined. Posting deducts from the underlying lots in order."
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setInputs((current) => [...current, { key: newKey(), group_key: "", qty_kg: "" }])}>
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
                        <option value="">Select raw material</option>
                        {rawLots.map((lot) => (
                          <option key={lot.key} value={lot.key}>
                            {lot.categoryName} / {lot.color} · {formatKg(lot.availableKg)} KG available
                          </option>
                        ))}
                      </Select>
                    </ErpLineTd>
                    <ErpLineTd label="Consumed KG">
                      <Input
                        id={`in-qty-${line.key}`}
                        type="text" inputMode="decimal"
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
                    { key: newKey(), category_id: goods[0]?.id ?? "", color: goods[0]?.defaultColor ?? "", qty_kg: "" },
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
                    <SelectWithAdd
                      addLabel="Add data type"
                      disabled={locked}
                      onAdd={() => setDanaCategoryModal({ lineKey: line.key, purpose: "good" })}
                    >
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
                        <option value="">Select data type</option>
                        {goods.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </Select>
                    </SelectWithAdd>
                  </ErpLineTd>
                  <ErpLineTd label="Color">
                    <SelectWithAdd addLabel="Add color" disabled={locked} onAdd={() => setColorModalLineKey(line.key)}>
                      <Select
                        id={`out-color-${line.key}`}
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
                    </SelectWithAdd>
                  </ErpLineTd>
                  <ErpLineTd label="KG">
                    <Input
                      id={`out-qty-${line.key}`}
                      type="text" inputMode="decimal"
                      min={0}
                      step="0.001"
                      className="w-full md:max-w-[8rem]"
                      disabled={locked}
                      value={line.qty_kg || ""}
                      onChange={(event) =>
                        setOutputs((current) =>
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
                  setWastes((current) => [...current, { key: newKey(), category_id: scraps[0]?.id ?? "", qty_kg: "" }])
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
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {wastes.map((line, index) => (
                <ErpLineTr key={line.key}>
                  <ErpLineTd label={`Scrap ${index + 1} · Type`}>
                    <SelectWithAdd
                      addLabel="Add scrap type"
                      disabled={locked}
                      onAdd={() => setDanaCategoryModal({ lineKey: line.key, purpose: "scrap" })}
                    >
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
                    </SelectWithAdd>
                  </ErpLineTd>
                  <ErpLineTd label="KG">
                    <Input
                      id={`w-qty-${line.key}`}
                      type="text" inputMode="decimal"
                      min={0}
                      step="0.001"
                      className="w-full md:max-w-[8rem]"
                      disabled={locked}
                      value={line.qty_kg || ""}
                      onChange={(event) =>
                        setWastes((current) =>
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
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />

      <QuickAddHallModal
        open={hallModalOpen}
        inertiaOnly={["halls", "flash"]}
        onClose={() => setHallModalOpen(false)}
        onCreated={(id) => {
          setHallModalOpen(false);
          form.setData("hall_id", String(id));
          toast.push({ tone: "success", title: "Production hall added" });
        }}
      />

      <QuickAddOperatorModal
        open={operatorModalOpen}
        inertiaOnly={["operators", "flash"]}
        onClose={() => setOperatorModalOpen(false)}
        onCreated={(id) => {
          setOperatorModalOpen(false);
          form.setData("operator_id", String(id));
          toast.push({ tone: "success", title: "Operator added" });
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
