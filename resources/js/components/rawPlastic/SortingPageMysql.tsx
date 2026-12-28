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
import { t } from "@/lib/labels";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  Field,
  FieldError,
  FormSection,
  Input,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  SearchableSelect,
  Select,
  SelectWithAdd,
  StatusBadge,
  statusLabel,
  Tabs,
  useToast,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatKg } from "@/lib/format"; 
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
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
        title={t("plasticSorting")}
        description={t("plasticSortingHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("rawMaterial") },
          { label: t("plasticSorting") },
        ]}
        summaries={null}
        exportPayload={{
          fileName: "plastic-sorting",
          title: t("plasticSorting"),
          headers: [t("batch"), t("date"), t("source"), t("inputKg"), t("classifiedKg"), t("unsortedRemainderKg"), t("status")],
          rows: history.data.map((row) => [
            row.number,
            row.date,
            row.lotLabel,
            row.inputKg,
            row.classifiedKg,
            row.unsortedRemainderKg,
            statusLabel(row.status),
          ]),
        }}
      >
        <Tabs
          value={tab}
          onChange={(id) => setTab(id as "new" | "history")}
          items={[
            { id: "new", label: t("newSorting") },
            { id: "history", label: t("sortingHistory") },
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
    input_kg: "",
    unsorted_remainder_kg: "",
    outputs: sortedCategories.slice(0, 3).map((c) => ({
      category_id: c.id,
      color_id: defaultColorId,
      qty_kg: "",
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
        qty_kg: Number(line.qty_kg) || 0,
        color_id: toPositiveIntOrNull(line.color_id as number | string | null),
      })),
      post,
    }));
    form.post("/raw-material/sorting", {
      preserveScroll: true,
      onSuccess: () => toast.push({ tone: "success", title: post ? t("sortingPosted") : t("draftSaved") }),
      onError: (errors) =>
        toast.push({
          tone: "danger",
          title: t("couldNotSave"),
          description: friendlyErrorSummary(errors as Record<string, string>),
        }),
    });
  };

  if (!unsortedLots.length) {
    return (
      <div className="rounded-card border border-brand-border bg-white p-6 text-sm text-brand-muted">
        {t("noUnsortedLots")}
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
          toast.push({ tone: "success", title: t("categoryAdded") });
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
          toast.push({ tone: "success", title: t("colorAdded") });
        }}
      />
      <FormSection layout="stack" title={t("newSortingBatch")} className="rounded-card border border-brand-border bg-white p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("date")} htmlFor="sort-date" error={form.errors.batch_date}>
            <Input id="sort-date" type="date" value={form.data.batch_date} onChange={(e) => form.setData("batch_date", e.target.value)} />
          </Field>
          <Field label={t("sourceUnsortedLot")} htmlFor="source-lot" error={form.errors.source_lot_id}>
            <Select id="source-lot" value={String(form.data.source_lot_id)} onChange={(e) => form.setData("source_lot_id", Number(e.target.value))}>
              {unsortedLots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.categoryName} · {lot.color} — {formatKg(lot.availableKg)} {t("kg")} ({lot.personName})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("inputKg")} htmlFor="input-kg" error={form.errors.input_kg} hint={selectedLot ? t("availableKgHint").replace("{n}", formatKg(selectedLot.availableKg)) : undefined}>
            <Input id="input-kg" type="text" inputMode="decimal" step="0.001" min={0} value={form.data.input_kg} onChange={(e) => form.setData("input_kg", e.target.value)} />
          </Field>
          <Field label={t("unsortedRemainderKg")} htmlFor="remainder-kg" error={form.errors.unsorted_remainder_kg}>
            <Input
              id="remainder-kg"
              type="text" inputMode="decimal"
              step="0.001"
              min={0}
              value={form.data.unsorted_remainder_kg}
              onChange={(e) => form.setData("unsorted_remainder_kg", e.target.value)}
            />
          </Field>
          <Field label={t("hall")} htmlFor="hall" error={form.errors.hall}>
            <Input id="hall" value={form.data.hall} onChange={(e) => form.setData("hall", e.target.value)} />
          </Field>
          <Field label={t("operator")} htmlFor="operator" error={form.errors.operator}>
            <Input id="operator" value={form.data.operator} onChange={(e) => form.setData("operator", e.target.value)} />
          </Field>
        </div>

        <div className="mt-2">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="section-title text-base">{t("classifiedOutputs")}</p>
            <SecondaryButton
              type="button"
              size="sm"
              onClick={() =>
                setOutputs([
                  ...form.data.outputs,
                  { category_id: sortedCategories[0]?.id ?? 0, color_id: defaultColorId, qty_kg: "" },
                ])
              }
            >
              <Plus className="h-4 w-4" /> {t("addLine")}
            </SecondaryButton>
          </div>
          <ErpLineTableWrap minWidth="44rem">
            <ErpLineThead>
              <tr>
                <ErpLineTh>{t("category")}</ErpLineTh>
                <ErpLineTh>{t("color")}</ErpLineTh>
                <ErpLineTh>{t("kg")}</ErpLineTh>
                <ErpLineTh align="center">{t("actions")}</ErpLineTh>
              </tr>
            </ErpLineThead>
            <ErpLineTbody>
              {form.data.outputs.map((line, index) => {
                const fieldErrors = form.errors as Record<string, string | undefined>;
                const showColor = Number(line.qty_kg) > 0;
                const categoryError = lineFieldError(fieldErrors, "outputs", index, "category_id");
                const colorError = lineFieldError(fieldErrors, "outputs", index, "color_id");
                const qtyError = lineFieldError(fieldErrors, "outputs", index, "qty_kg");

                return (
                  <ErpLineTr key={index}>
                    <ErpLineTd label={`${t("line")} ${index + 1} · ${t("category")}`}>
                      <SelectWithAdd addLabel={t("addCategory")} onAdd={() => setCategoryModalIndex(index)}>
                        <SearchableSelect
                          id={`out-cat-${index}`}
                          truncateSelection={false}
                          value={String(line.category_id)}
                          options={categoryOptions}
                          emptyTitle={t("noCategories")}
                          emptyDescription={t("usePlusOrAdmin")}
                          aria-invalid={Boolean(categoryError)}
                          onChange={(value) => {
                            const next = [...form.data.outputs];
                            next[index] = { ...line, category_id: Number(value) };
                            setOutputs(next);
                          }}
                        />
                      </SelectWithAdd>
                      <FieldError error={categoryError} />
                    </ErpLineTd>
                    <ErpLineTd label={t("color")}>
                      <SelectWithAdd addLabel={t("addColor")} onAdd={() => setColorModalIndex(index)}>
                        <SearchableSelect
                          id={`out-color-${index}`}
                          truncateSelection={false}
                          value={line.color_id ? String(line.color_id) : ""}
                          options={colorOptions}
                          emptyTitle={t("noColors")}
                          emptyDescription={t("usePlusOrAdmin")}
                          aria-invalid={Boolean(colorError)}
                          onChange={(value) => {
                            const next = [...form.data.outputs];
                            next[index] = { ...line, color_id: Number(value) };
                            setOutputs(next);
                          }}
                        />
                      </SelectWithAdd>
                      <FieldError error={colorError} />
                    </ErpLineTd>
                    <ErpLineTd label={t("kg")}>
                      <Input
                        id={`out-qty-${index}`}
                        type="text" inputMode="decimal"
                        step="0.001"
                        min={0}
                        className="w-full md:max-w-[7.5rem]"
                        value={line.qty_kg || ""}
                        aria-invalid={qtyError ? true : undefined}
                        onChange={(e) => {
                          const next = [...form.data.outputs];
                          next[index] = { ...line, qty_kg: e.target.value };
                          setOutputs(next);
                        }}
                      />
                      <FieldError error={qtyError} />
                    </ErpLineTd>
                    <ErpLineTd label={t("actions")} align="center">
                      <OutlineButton
                        type="button"
                        size="sm"
                        className="w-full md:w-auto"
                        disabled={form.data.outputs.length === 1}
                        aria-label={`${t("remove")} ${t("line")} ${index + 1}`}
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
          {t("classifiedKg")} {formatKg(classified)} + {t("unsortedRemainderKg")} {formatKg(remainder)} = {formatKg(classified + remainder)} {t("kg")} · {t("inputKg")} {formatKg(input)} {t("kg")} · {t("difference")} {formatKg(gap)} {t("kg")}
        </p>
        {formError ? <p className="mt-2 text-sm text-brand-danger">{formError}</p> : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
            {t("saveForLater")}
          </SecondaryButton>
          <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
            {t("confirmSorting")}
          </PrimaryButton>
        </div>
      </FormSection>

      <ConfirmationDialog
        open={confirmPost}
        title={t("confirmSortingQuestion")}
        description={t("confirmSortingHelp")}
        confirmLabel={t("confirm")}
        busy={form.processing}
        onConfirm={() => submit(true)}
        onCancel={() => setConfirmPost(false)}
      />
    </>
  );
}

function SortingHistoryMysql({ history, filters }: { history: LaravelPaginator<HistoryRow>; filters: Record<string, string | undefined> }) {
  const toast = useToast();
  const busy = useMutationBusy();
  const columns: Column<HistoryRow>[] = [
    { id: "number", header: t("batch"), cell: (row) => row.number },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
    { id: "lot", header: t("source"), cell: (row) => row.lotLabel },
    { id: "input", header: t("inputKg"), align: "right", cell: (row) => formatKg(row.inputKg) },
    { id: "classified", header: t("classifiedKg"), align: "right", cell: (row) => formatKg(row.classifiedKg) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
    {
      id: "actions",
      header: t("actions"),
      cell: (row) =>
        row.status !== "cancelled" ? (
          <OutlineButton
            size="sm"
            type="button"
            processing={busy}
            onClick={() =>
              router.post(`/raw-material/sorting/${row.id}/cancel`, {}, {
                onSuccess: () => toast.push({ tone: "success", title: t("cancelledToast") }),
              })
            }
          >
            {t("cancel")}
          </OutlineButton>
        ) : null,
    },
  ];

  return (
    <div className="rounded-card border border-brand-border bg-white p-4">
      <DataTable
        columns={columns}
        rows={history.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noSortingBatches")}
        emptyDescription={t("noSortingBatchesHelp")}
      />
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
