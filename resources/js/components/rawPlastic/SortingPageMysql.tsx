import { useMemo, useState } from "react";
import { MasterDataEmptyHint } from "@/components/admin/MasterDataEmptyHint";
import {
  ErpLineTableWrap,
  ErpLineThead,
  ErpLineTh,
  ErpLineTbody,
  ErpLineTr,
  ErpLineTd,
} from "@/components/patterns/ErpLineTable";
import { QuickAddCategoryModal } from "@/components/masters/QuickAddCategoryModal";
import { QuickAddColorModal } from "@/components/masters/QuickAddColorModal";
import { friendlyErrorSummary, lineFieldError, toPositiveIntOrNull } from "@/lib/formErrors";
import { masterSelectOptions } from "./lineHelpers";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  Field,
  FormSection,
  Input,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  SearchableSelect,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import { roundKg, todayIsoDate } from "@/rawPlastic/utils";
import type { LaravelPaginator, ServerCategory, ServerColor } from "./receivingServerTypes";

type UnsortedLot = {
  id: number;
  personName?: string;
  categoryName?: string;
  color: string;
  availableKg: number;
  sourceReceiptId: string;
};

type HistoryRow = {
  id: number;
  number: string;
  date: string;
  inputKg: number;
  classifiedKg: number;
  unsortedRemainderKg: number;
  status: string;
  operator: string;
  lotLabel: string;
};

type Props = {
  unsortedLots: UnsortedLot[];
  categories: ServerCategory[];
  colors: ServerColor[];
  history: LaravelPaginator<HistoryRow>;
  filters: Record<string, string | undefined>;
};

export function SortingPageMysql({ unsortedLots, categories, colors, history, filters }: Props) {
  const [tab, setTab] = useState<"new" | "history">("new");

  return (
    <div className="w-full space-y-4">
      <ListingPage
        title="Plastic Sorting"
        description="MySQL persistence. Classified outputs plus unsorted remainder must equal input KG."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Raw Material" },
          { label: "Plastic Sorting" },
        ]}
        summaries={null}
      >
        <p className="text-xs font-medium text-[#0f766e]">Data source: MySQL</p>
        <Tabs
          value={tab}
          onChange={(id) => setTab(id as "new" | "history")}
          items={[
            { id: "new", label: "New sorting" },
            { id: "history", label: "Sorting history" },
          ]}
        />
      </ListingPage>
      {tab === "new" ? <SortingFormMysql unsortedLots={unsortedLots} categories={categories} colors={colors} /> : <SortingHistoryMysql history={history} filters={filters} />}
    </div>
  );
}

function SortingFormMysql({
  unsortedLots,
  categories,
  colors,
}: {
  unsortedLots: UnsortedLot[];
  categories: ServerCategory[];
  colors: ServerColor[];
}) {
  const toast = useToast();
  const sortedCategories = useMemo(() => categories.filter((c) => !c.isUnsortedBucket), [categories]);
  const categoryOptions = useMemo(() => masterSelectOptions(sortedCategories), [sortedCategories]);
  const colorOptions = useMemo(() => masterSelectOptions(colors), [colors]);
  const [confirmPost, setConfirmPost] = useState(false);
  const [categoryModalIndex, setCategoryModalIndex] = useState<number | null>(null);
  const [colorModalIndex, setColorModalIndex] = useState<number | null>(null);
  const defaultColorId = colors[0]?.id ?? null;

  const form = useForm({
    batch_date: todayIsoDate(),
    source_lot_id: unsortedLots[0]?.id ?? "",
    hall: "Hall A",
    operator: "",
    notes: "",
    input_kg: 0,
    unsorted_remainder_kg: 0,
    outputs: sortedCategories.slice(0, 3).map((c) => ({
      category_id: c.id,
      color_id: defaultColorId,
      qty_kg: 0,
    })),
    post: false,
  });

  const selectedLot = unsortedLots.find((l) => l.id === Number(form.data.source_lot_id));
  const classified = form.data.outputs.reduce((s, line) => s + Number(line.qty_kg || 0), 0);
  const remainder = Number(form.data.unsorted_remainder_kg) || 0;
  const input = Number(form.data.input_kg) || 0;
  const gap = roundKg(classified + remainder - input);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const setOutputs = (next: typeof form.data.outputs) => form.setData("outputs", next);

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      source_lot_id: Number(data.source_lot_id),
      input_kg: Number(data.input_kg),
      unsorted_remainder_kg: Number(data.unsorted_remainder_kg),
      outputs: data.outputs.map((line) => ({
        ...line,
        color_id: toPositiveIntOrNull(line.color_id as number | string | null),
      })),
      post,
    }));
    form.post("/raw-material/sorting", {
      preserveScroll: true,
      onSuccess: () => toast.push({ tone: "success", title: post ? "Sorting posted" : "Draft saved" }),
      onError: (errors) =>
        toast.push({
          tone: "danger",
          title: "Could not save",
          description: friendlyErrorSummary(errors as Record<string, string>),
        }),
    });
  };

  if (!unsortedLots.length) {
    return (
      <div className="rounded-card border border-brand-border bg-white p-6 text-sm text-brand-muted">
        No unsorted lots with available KG. Post a plastic receipt first.
      </div>
    );
  }

  if (!colors.length || !sortedCategories.length) {
    return (
      <div className="rounded-card border border-brand-border bg-white p-6">
        {!sortedCategories.length ? <MasterDataEmptyHint kind="categories" /> : null}
        {!colors.length ? <MasterDataEmptyHint kind="colors" /> : null}
      </div>
    );
  }

  return (
  <>
      <QuickAddCategoryModal
        open={categoryModalIndex !== null}
        onClose={() => setCategoryModalIndex(null)}
        onCreated={(id) => {
          const index = categoryModalIndex;
          setCategoryModalIndex(null);
          if (index === null) return;
          const next = [...form.data.outputs];
          next[index] = { ...next[index], category_id: id };
          setOutputs(next);
          toast.push({ tone: "success", title: "Category added" });
        }}
      />
      <QuickAddColorModal
        open={colorModalIndex !== null}
        onClose={() => setColorModalIndex(null)}
        onCreated={(id) => {
          const index = colorModalIndex;
          setColorModalIndex(null);
          if (index === null) return;
          const next = [...form.data.outputs];
          next[index] = { ...next[index], color_id: id };
          setOutputs(next);
          toast.push({ tone: "success", title: "Color added" });
        }}
      />
      <FormSection layout="stack" title="New sorting batch" className="rounded-card border border-brand-border bg-white p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date" htmlFor="sort-date">
            <Input id="sort-date" type="date" value={form.data.batch_date} onChange={(e) => form.setData("batch_date", e.target.value)} />
          </Field>
          <Field label="Source unsorted lot" htmlFor="source-lot">
            <Select id="source-lot" value={String(form.data.source_lot_id)} onChange={(e) => form.setData("source_lot_id", Number(e.target.value))}>
              {unsortedLots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.categoryName} · {lot.color} — {formatKg(lot.availableKg)} KG ({lot.personName})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Input KG" htmlFor="input-kg" hint={selectedLot ? `Available ${formatKg(selectedLot.availableKg)} KG` : undefined}>
            <Input id="input-kg" type="number" step="0.001" min={0} value={form.data.input_kg} onChange={(e) => form.setData("input_kg", Number(e.target.value))} />
          </Field>
          <Field label="Unsorted remainder KG" htmlFor="remainder-kg">
            <Input
              id="remainder-kg"
              type="number"
              step="0.001"
              min={0}
              value={form.data.unsorted_remainder_kg}
              onChange={(e) => form.setData("unsorted_remainder_kg", Number(e.target.value))}
            />
          </Field>
          <Field label="Hall" htmlFor="hall">
            <Input id="hall" value={form.data.hall} onChange={(e) => form.setData("hall", e.target.value)} />
          </Field>
          <Field label="Operator" htmlFor="operator">
            <Input id="operator" value={form.data.operator} onChange={(e) => form.setData("operator", e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" htmlFor="sort-notes" className="mt-4">
          <Textarea id="sort-notes" rows={2} value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} />
        </Field>

        <div className="mt-2">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="section-title text-base">Classified outputs</p>
            <SecondaryButton
              type="button"
              size="sm"
              onClick={() =>
                setOutputs([
                  ...form.data.outputs,
                  { category_id: sortedCategories[0]?.id ?? 0, color_id: defaultColorId, qty_kg: 0 },
                ])
              }
            >
              <Plus className="h-4 w-4" /> Add line
            </SecondaryButton>
          </div>
          <ErpLineTableWrap minWidth="44rem">
            <ErpLineThead>
              <tr>
                <ErpLineTh>Category</ErpLineTh>
                <ErpLineTh>Color</ErpLineTh>
                <ErpLineTh>KG</ErpLineTh>
                <ErpLineTh align="center">Actions</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {form.data.outputs.map((line, index) => {
                const fieldErrors = form.errors as Record<string, string | undefined>;
                const showColor = Number(line.qty_kg) > 0;
                const categoryError = lineFieldError(fieldErrors, "outputs", index, "category_id");
                const colorError = lineFieldError(fieldErrors, "outputs", index, "color_id");

                return (
                  <ErpLineTr key={index}>
                    <ErpLineTd label={`Output ${index + 1} · Category`}>
                      <div className="flex gap-2">
                        <SearchableSelect
                          id={`out-cat-${index}`}
                          className="min-w-[10rem] flex-1 md:min-w-0"
                          truncateSelection={false}
                          value={String(line.category_id)}
                          options={categoryOptions}
                          emptyTitle="No categories"
                          emptyDescription="Use + beside this field or Administration."
                          aria-invalid={Boolean(categoryError)}
                          onChange={(value) => {
                            const next = [...form.data.outputs];
                            next[index] = { ...line, category_id: Number(value) };
                            setOutputs(next);
                          }}
                        />
                        <OutlineButton
                          type="button"
                          className="shrink-0"
                          title="Add Category"
                          aria-label="Add Category"
                          onClick={() => setCategoryModalIndex(index)}
                        >
                          <Plus className="h-4 w-4" aria-hidden />
                        </OutlineButton>
                      </div>
                      {categoryError ? <p className="mt-1 text-xs text-brand-danger">{categoryError}</p> : null}
                    </ErpLineTd>
                    <ErpLineTd label="Color">
                      <div className="flex gap-2">
                        <SearchableSelect
                          id={`out-color-${index}`}
                          className="min-w-[10rem] flex-1 md:min-w-0"
                          truncateSelection={false}
                          value={line.color_id ? String(line.color_id) : ""}
                          options={colorOptions}
                          emptyTitle="No colors"
                          emptyDescription="Use + beside this field or Administration."
                          aria-invalid={Boolean(colorError)}
                          onChange={(value) => {
                            const next = [...form.data.outputs];
                            next[index] = { ...line, color_id: Number(value) };
                            setOutputs(next);
                          }}
                        />
                        <OutlineButton
                          type="button"
                          className="shrink-0"
                          title="Add Color"
                          aria-label="Add Color"
                          onClick={() => setColorModalIndex(index)}
                        >
                          <Plus className="h-4 w-4" aria-hidden />
                        </OutlineButton>
                      </div>
                      {colorError ? <p className="mt-1 text-xs text-brand-danger">{colorError}</p> : null}
                    </ErpLineTd>
                    <ErpLineTd label="KG">
                      <Input
                        id={`out-qty-${index}`}
                        type="number"
                        step="0.001"
                        min={0}
                        className="w-full md:max-w-[7.5rem]"
                        value={line.qty_kg || ""}
                        onChange={(e) => {
                          const next = [...form.data.outputs];
                          next[index] = { ...line, qty_kg: Number(e.target.value) };
                          setOutputs(next);
                        }}
                      />
                    </ErpLineTd>
                    <ErpLineTd label="Actions" align="center">
                      <OutlineButton
                        type="button"
                        size="sm"
                        className="w-full md:w-auto"
                        disabled={form.data.outputs.length === 1}
                        aria-label={`Remove output ${index + 1}`}
                        onClick={() => setOutputs(form.data.outputs.filter((_, i) => i !== index))}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </OutlineButton>
                    </ErpLineTd>
                  </ErpLineTr>
                );
              })}
            </ErpLineTbody>
          </ErpLineTableWrap>
        </div>

        <p className="mt-4 text-sm text-brand-muted">
          Classified {formatKg(classified)} + remainder {formatKg(remainder)} = {formatKg(classified + remainder)} KG · Input {formatKg(input)} KG · Gap {formatKg(gap)} KG
        </p>
        {formError ? <p className="mt-2 text-sm text-brand-danger">{formError}</p> : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <SecondaryButton type="button" disabled={form.processing} onClick={() => submit(false)}>
            Save draft
          </SecondaryButton>
          <PrimaryButton type="button" disabled={form.processing} onClick={() => setConfirmPost(true)}>
            Post sorting
          </PrimaryButton>
        </div>
      </FormSection>

      <ConfirmationDialog
        open={confirmPost}
        title="Post sorting?"
        description="Posting updates raw plastic stock lots and movements."
        confirmLabel="Post"
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
        onCancel={() => setConfirmPost(false)}
      />
    </>
  );
}

function SortingHistoryMysql({ history, filters }: { history: LaravelPaginator<HistoryRow>; filters: Record<string, string | undefined> }) {
  const toast = useToast();
  const columns: Column<HistoryRow>[] = [
    { id: "number", header: "Batch", cell: (row) => row.number },
    { id: "date", header: "Date", cell: (row) => row.date },
    { id: "lot", header: "Source", cell: (row) => row.lotLabel },
    { id: "input", header: "Input KG", align: "right", cell: (row) => formatKg(row.inputKg) },
    { id: "classified", header: "Classified", align: "right", cell: (row) => formatKg(row.classifiedKg) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
    {
      id: "actions",
      header: "",
      cell: (row) =>
        row.status !== "cancelled" ? (
          <OutlineButton
            size="sm"
            type="button"
            onClick={() =>
              router.post(`/raw-material/sorting/${row.id}/cancel`, {}, {
                onSuccess: () => toast.push({ tone: "success", title: "Cancelled" }),
              })
            }
          >
            Cancel
          </OutlineButton>
        ) : null,
    },
  ];

  return (
    <div className="rounded-card border border-brand-border bg-white p-4">
      <DataTable columns={columns} rows={history.data} rowKey={(row) => String(row.id)} emptyTitle="No sorting batches" />
      <Pagination
        className="mt-4"
        page={history.current_page}
        pageSize={history.per_page}
        total={history.total}
        onPageChange={(page) => router.get("/raw-material/sorting", { ...filters, page: String(page) }, { preserveState: true })}
      />
    </div>
  );
}