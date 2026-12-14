import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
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
import { QuickAddProductModal } from "@/components/masters/QuickAddProductModal";
import { bagsModeBlockedHint, bagsToKg, usableKgPerBag, type QtyMode } from "@/lib/bagQuantity";
import { formatKg, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { parseNumericInput } from "@/lib/numericInput";
import { todayIsoDate } from "@/rawPlastic/utils";
import type {
  InvoiceDetail,
  OrderFromInvoice,
  SalesDanaOption,
  SalesLineType,
  SalesPersonOption,
  SalesProductOption,
} from "./salesMysqlTypes";

type Line = {
  key: string;
  order_line_id?: number | null;
  line_type: SalesLineType;
  product_id: number | "";
  dana_key: string;
  dana_category_id: number | "";
  color: string;
  qty_mode: QtyMode;
  bag_count: number | string;
  qty_kg: number | string;
  rate_per_kg: number | string;
  orderedKg?: number;
  invoicedKg?: number;
  remainingKg?: number;
  productName?: string;
};

type Props = {
  invoice: InvoiceDetail | null;
  fromOrder: OrderFromInvoice | null;
  people: SalesPersonOption[];
  products: SalesProductOption[];
  danaOptions?: SalesDanaOption[];
  availableByProduct: Record<number, number>;
};

function newKey() {
  return `iline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function emptyLine(): Line {
  return {
    key: newKey(),
    line_type: "bag",
    product_id: "",
    dana_key: "",
    dana_category_id: "",
    color: "",
    qty_mode: "kg",
    bag_count: "",
    qty_kg: "",
    rate_per_kg: "",
  };
}

function lineKgPerBag(
  line: Pick<Line, "line_type" | "product_id" | "dana_key">,
  products: SalesProductOption[],
  danaOptions: SalesDanaOption[],
): number | null {
  if (line.line_type === "dana") {
    const option = danaOptions.find((entry) => entry.key === line.dana_key);
    return usableKgPerBag(option?.kgPerBag);
  }
  const product = products.find((entry) => entry.id === line.product_id);
  return usableKgPerBag(product?.kgPerBag, product?.isActive !== false);
}

function danaKeyOf(categoryId: number | "" | null | undefined, color: string | null | undefined) {
  if (!categoryId) return "";
  return `${categoryId}|${(color ?? "").trim().toLowerCase()}`;
}

export function InvoiceFormMysql({
  invoice,
  fromOrder,
  people,
  products,
  danaOptions = [],
  availableByProduct,
}: Props) {
  const toast = useToast();
  const mutationBusy = useMutationBusy();
  const locked = invoice?.status === "posted" || invoice?.status === "cancelled";
  const fromOrderMode = Boolean(fromOrder) || Boolean(invoice?.orderId);
  const [personModal, setPersonModal] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", phone: "" });
  const [confirmPost, setConfirmPost] = useState(false);
  const [productModalLineKey, setProductModalLineKey] = useState<string | null>(null);
  const orderMeta = new Map((fromOrder?.lines ?? []).map((line) => [line.orderLineId, line]));
  const sourceLines: Line[] = invoice?.lines.length
    ? invoice.lines.map((line) => {
        const meta = line.orderLineId ? orderMeta.get(line.orderLineId) : undefined;
        const lineType = (line.lineType ?? meta?.lineType ?? "bag") as SalesLineType;
        return {
          key: String(line.id ?? newKey()),
          order_line_id: line.orderLineId ?? meta?.orderLineId ?? null,
          line_type: lineType,
          product_id: line.productId ?? "",
          dana_key: danaKeyOf(line.danaCategoryId ?? meta?.danaCategoryId, line.color ?? meta?.color),
          dana_category_id: line.danaCategoryId ?? "",
          color: line.color ?? "",
          qty_mode: "kg",
          bag_count: "",
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
          orderedKg: meta?.orderedKg,
          invoicedKg: meta?.invoicedKg,
          remainingKg: meta?.remainingKg,
          productName: line.productName ?? meta?.productName,
        };
      })
    : fromOrder?.lines.length
      ? fromOrder.lines.map((line) => ({
          key: newKey(),
          order_line_id: line.orderLineId,
          line_type: (line.lineType ?? "bag") as SalesLineType,
          product_id: line.productId ?? "",
          dana_key: danaKeyOf(line.danaCategoryId, line.color),
          dana_category_id: line.danaCategoryId ?? "",
          color: line.color ?? "",
          qty_mode: "kg" as QtyMode,
          bag_count: "",
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
          orderedKg: line.orderedKg,
          invoicedKg: line.invoicedKg,
          remainingKg: line.remainingKg,
          productName: line.productName,
        }))
      : [emptyLine()];
  const [lines, setLines] = useState<Line[]>(sourceLines);

  const form = useForm({
    invoice_date: invoice?.date ?? fromOrder?.date ?? todayIsoDate(),
    person_id: invoice?.personId ? String(invoice.personId) : fromOrder?.personId ? String(fromOrder.personId) : "",
    order_id: invoice?.orderId ? String(invoice.orderId) : fromOrder?.id ? String(fromOrder.id) : "",
    discount: invoice?.discount != null ? String(invoice.discount) : fromOrder?.discount != null ? String(fromOrder.discount) : "",
    received_amount: invoice?.receivedAmount != null ? String(invoice.receivedAmount) : "",
    post: false,
  });

  const totals = useMemo(() => {
    const totalKg = lines.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const subtotal = lines.reduce(
      (sum, line) => sum + (Number(line.qty_kg) || 0) * (Number(line.rate_per_kg) || 0),
      0,
    );
    const discount = Number(form.data.discount) || 0;
    const total = Math.max(subtotal - discount, 0);
    const received = Number(form.data.received_amount) || 0;
    return { totalKg, subtotal, total, outstanding: Math.max(total - received, 0) };
  }, [lines, form.data.discount, form.data.received_amount]);

  const formError = (form.errors as Record<string, string | undefined>).form;

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      discount: Number(data.discount) || 0,
      received_amount: Number(data.received_amount) || 0,
      post,
      lines: lines
        .filter((line) => {
          if (Number(line.qty_kg) <= 0) return false;
          return line.line_type === "dana" ? Boolean(line.dana_category_id && line.color) : Boolean(line.product_id);
        })
        .map((line) =>
          line.line_type === "dana"
            ? {
                line_type: "dana",
                dana_category_id: Number(line.dana_category_id),
                color: line.color,
                order_line_id: line.order_line_id || null,
                qty_kg: Number(line.qty_kg) || 0,
                rate_per_kg: Number(line.rate_per_kg) || 0,
              }
            : {
                line_type: "bag",
                product_id: Number(line.product_id),
                order_line_id: line.order_line_id || null,
                qty_kg: Number(line.qty_kg) || 0,
                rate_per_kg: Number(line.rate_per_kg) || 0,
              },
        ),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save invoice" }) };
    if (invoice) {
      form.put(`/sales/invoices/${invoice.id}`, options);
    } else {
      form.post("/sales/invoices", options);
    }
  };

  const updateLine = (key: string, patch: Partial<Line>) => {
    setLines((current) => current.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)));
  };

  return (
    <>
      <FormPage
        title={invoice ? `Edit ${invoice.number}` : fromOrder ? `Invoice from ${fromOrder.number}` : "New sales invoice"}
        description={
          fromOrder
            ? `Invoice quantity can be less than remaining, but cannot exceed remaining KG on ${fromOrder.number}. Posting deducts stock and writes the customer receivable.`
            : "Posting consumes finished bag and/or Dana stock and creates a customer receivable."
        }
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Invoices", href: "/sales/invoices" },
          { label: invoice ? invoice.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/sales/invoices/${invoice?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/invoices">Cancel</OutlineButton>
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
                Post invoice
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Header">
          <FormField
            id="inv-date"
            label="Invoice date"
            type="date"
            required
            disabled={locked}
            value={form.data.invoice_date}
            onChange={(event) => form.setData("invoice_date", event.target.value)}
          />
          {fromOrder ? (
            <Field label="Original order" htmlFor="orig-order">
              <p id="orig-order" className="flex h-10 items-center font-semibold text-brand-ink">{fromOrder.number}</p>
            </Field>
          ) : null}
          <Field label="Customer" htmlFor="person" required>
            <SelectWithAdd addLabel="Add person" disabled={locked || fromOrderMode} onAdd={() => setPersonModal(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked || fromOrderMode}
                onChange={(event) => form.setData("person_id", event.target.value)}
              >
                <option value="">Select customer</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                    {person.phone ? ` · ${person.phone}` : ""}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
        </FormSection>

        <FormSection
          title="Lines"
          actions={
            locked || fromOrderMode ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setLines((current) => [...current, emptyLine()])}>
                <Plus className="h-4 w-4" aria-hidden />
                Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => {
              const danaOption = danaOptions.find((option) => option.key === line.dana_key);
              const available =
                line.line_type === "dana"
                  ? (danaOption?.availableKg ?? 0)
                  : availableByProduct[Number(line.product_id)] ?? 0;

              return (
                <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <Field label={`Type ${index + 1}`} htmlFor={`t-${line.key}`} required>
                      {fromOrderMode ? (
                        <p id={`t-${line.key}`} className="flex h-10 items-center font-medium">
                          {line.line_type === "dana" ? "Dana" : "Finished Bags"}
                        </p>
                      ) : (
                        <Select
                          id={`t-${line.key}`}
                          value={line.line_type}
                          disabled={locked}
                          onChange={(event) =>
                            updateLine(line.key, {
                              line_type: event.target.value as SalesLineType,
                              product_id: "",
                              dana_key: "",
                              dana_category_id: "",
                              color: "",
                              qty_mode: "kg",
                              bag_count: "",
                            })
                          }
                        >
                          <option value="bag">Finished Bags</option>
                          <option value="dana">Dana</option>
                        </Select>
                      )}
                    </Field>
                  </div>
                  <div className={fromOrderMode ? "md:col-span-9" : "md:col-span-5"}>
                    <Field
                      label={line.line_type === "dana" ? `Dana ${index + 1}` : `Product ${index + 1}`}
                      htmlFor={`p-${line.key}`}
                      required
                    >
                      {fromOrderMode ? (
                        <p id={`p-${line.key}`} className="flex h-10 items-center font-medium">
                          {line.productName ?? "—"}
                        </p>
                      ) : line.line_type === "dana" ? (
                        <Select
                          id={`p-${line.key}`}
                          value={line.dana_key}
                          disabled={locked}
                          onChange={(event) => {
                            const option = danaOptions.find((entry) => entry.key === event.target.value);
                            const nextKg = usableKgPerBag(option?.kgPerBag);
                            updateLine(line.key, {
                              dana_key: event.target.value,
                              dana_category_id: option?.categoryId ?? "",
                              color: option?.color ?? "",
                              qty_mode: nextKg == null ? "kg" : line.qty_mode,
                              bag_count: nextKg == null ? "" : line.bag_count,
                              qty_kg:
                                line.qty_mode === "bags" && nextKg != null && parseNumericInput(String(line.bag_count)) > 0
                                  ? bagsToKg(parseNumericInput(String(line.bag_count)), nextKg)
                                  : line.qty_kg,
                            });
                          }}
                        >
                          <option value="">Select Dana</option>
                          {danaOptions.map((option) => (
                            <option key={option.key} value={option.key}>
                              {option.categoryName ?? "Dana"}
                              {option.color ? ` — ${option.color}` : ""} · {formatKg(option.availableKg)} KG
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <SelectWithAdd
                          addLabel="Add product"
                          disabled={locked}
                          onAdd={() => setProductModalLineKey(line.key)}
                        >
                          <Select
                            id={`p-${line.key}`}
                            value={line.product_id}
                            disabled={locked}
                            onChange={(event) => {
                              const productId = event.target.value ? Number(event.target.value) : "";
                              const product = products.find((entry) => entry.id === productId);
                              const nextKg = usableKgPerBag(product?.kgPerBag, product?.isActive !== false);
                              updateLine(line.key, {
                                product_id: productId,
                                qty_mode: nextKg == null ? "kg" : line.qty_mode,
                                bag_count: nextKg == null ? "" : line.bag_count,
                                qty_kg:
                                  line.qty_mode === "bags" && nextKg != null && parseNumericInput(String(line.bag_count)) > 0
                                    ? bagsToKg(parseNumericInput(String(line.bag_count)), nextKg)
                                    : line.qty_kg,
                              });
                            }}
                          >
                            <option value="">Select product</option>
                            {products.map((product) => (
                              <option key={product.id} value={product.id}>
                                {product.name} · {formatKg(availableByProduct[product.id] ?? 0)} KG
                              </option>
                            ))}
                          </Select>
                        </SelectWithAdd>
                      )}
                    </Field>
                  </div>
                  {fromOrderMode ? (
                    <>
                      <div className="md:col-span-3">
                        <Field label="Ordered KG" htmlFor={`ord-${line.key}`}>
                          <p id={`ord-${line.key}`} className="flex h-10 items-center tabular-nums">
                            {formatKg(line.orderedKg ?? 0)}
                          </p>
                        </Field>
                      </div>
                      <div className="md:col-span-3">
                        <Field label="Previously invoiced" htmlFor={`invd-${line.key}`}>
                          <p id={`invd-${line.key}`} className="flex h-10 items-center tabular-nums">
                            {formatKg(line.invoicedKg ?? 0)}
                          </p>
                        </Field>
                      </div>
                      <div className="md:col-span-3">
                        <Field label="Remaining KG" htmlFor={`rem-${line.key}`}>
                          <p id={`rem-${line.key}`} className="flex h-10 items-center tabular-nums">
                            {formatKg(line.remainingKg ?? 0)}
                          </p>
                        </Field>
                      </div>
                      <div className="md:col-span-3">
                        <p className="flex h-10 items-center text-sm text-brand-muted">Stock {formatKg(available)} KG</p>
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-4">
                      <p className="flex h-10 items-end text-sm text-brand-muted pb-2">Available {formatKg(available)} KG</p>
                    </div>
                  )}
                  {(() => {
                    const kgPerBag = lineKgPerBag(line, products, danaOptions);
                    const hasSelection =
                      line.line_type === "dana" ? Boolean(line.dana_key) : Boolean(line.product_id);
                    const bagsBlocked = kgPerBag == null;
                    const bagsHint = bagsBlocked
                      ? bagsModeBlockedHint(line.line_type === "dana" ? "dana" : "bag", hasSelection)
                      : `${formatKg(kgPerBag)} KG per bag`;
                    return (
                      <>
                        <div className="md:col-span-2">
                          <Field label="Qty mode" htmlFor={`m-${line.key}`}>
                            <Select
                              id={`m-${line.key}`}
                              value={line.qty_mode}
                              disabled={locked}
                              onChange={(event) => {
                                const mode = event.target.value as QtyMode;
                                updateLine(line.key, {
                                  qty_mode: mode,
                                  bag_count: mode === "kg" ? "" : line.bag_count,
                                  qty_kg: mode === "bags" && bagsBlocked ? "" : line.qty_kg,
                                });
                              }}
                            >
                              <option value="kg">KG</option>
                              <option value="bags">Bags</option>
                            </Select>
                          </Field>
                          {bagsBlocked ? <p className="mt-1 text-xs text-brand-muted">{bagsHint}</p> : null}
                        </div>
                        {line.qty_mode === "bags" ? (
                          <>
                            <div className="md:col-span-2">
                              <FormField
                                id={`b-${line.key}`}
                                label="Number of bags"
                                type="text"
                                inputMode="decimal"
                                disabled={locked || bagsBlocked}
                                hint={`= ${formatKg(Number(line.qty_kg) || 0)} KG`}
                                value={line.bag_count || ""}
                                onChange={(event) => {
                                  const bags = parseNumericInput(event.target.value);
                                  const nextKg = kgPerBag != null && bags > 0 ? bagsToKg(bags, kgPerBag) : "";
                                  updateLine(line.key, {
                                    bag_count: event.target.value,
                                    qty_kg: nextKg === "" ? "" : nextKg,
                                  });
                                }}
                              />
                            </div>
                            <div className="md:col-span-2">
                              <Field label="Calculated KG" htmlFor={`qc-${line.key}`}>
                                <p id={`qc-${line.key}`} className="flex h-10 items-center font-semibold tabular-nums">
                                  {formatKg(Number(line.qty_kg) || 0)} KG
                                </p>
                              </Field>
                            </div>
                          </>
                        ) : (
                          <div className="md:col-span-3">
                            <FormField
                              id={`q-${line.key}`}
                              label="Invoice KG"
                              type="text"
                              inputMode="decimal"
                              disabled={locked}
                              value={line.qty_kg || ""}
                              onChange={(event) => updateLine(line.key, { qty_kg: event.target.value, bag_count: "" })}
                            />
                          </div>
                        )}
                      </>
                    );
                  })()}
                  <div className="md:col-span-3">
                    <FormField
                      id={`r-${line.key}`}
                      label="Rate / KG"
                      type="text"
                      inputMode="decimal"
                      disabled={locked}
                      value={line.rate_per_kg || ""}
                      onChange={(event) => updateLine(line.key, { rate_per_kg: event.target.value })}
                    />
                  </div>
                  <div className="flex items-end md:col-span-1">
                    <OutlineButton
                      type="button"
                      className="w-full"
                      disabled={locked || lines.length === 1 || fromOrderMode}
                      aria-label={`Remove line ${index + 1}`}
                      onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>

        <FormSection title="Amounts">
          <FormField
            id="discount"
            label="Discount"
            type="text"
            inputMode="decimal"
            disabled={locked}
            value={form.data.discount || ""}
            onChange={(event) => form.setData("discount", event.target.value)}
          />
          <FormField
            id="received"
            label="Received now"
            type="text"
            inputMode="decimal"
            disabled={locked}
            value={form.data.received_amount || ""}
            onChange={(event) => form.setData("received_amount", event.target.value)}
          />
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-4">
          <p className="text-sm">
            KG <span className="block font-semibold tabular-nums">{formatKg(totals.totalKg)}</span>
          </p>
          <p className="text-sm">
            Subtotal <span className="block font-semibold tabular-nums">{formatPkr(totals.subtotal)}</span>
          </p>
          <p className="text-sm">
            Total <span className="block font-semibold tabular-nums">{formatPkr(totals.total)}</span>
          </p>
          <p className="text-sm">
            Outstanding <span className="block font-semibold tabular-nums">{formatPkr(totals.outstanding)}</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this invoice?"
        description={`This will sell ${formatKg(totals.totalKg)} KG and create a ${formatPkr(totals.total)} receivable.`}
        confirmLabel="Post invoice"
        tone="primary"
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />

      {personModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102A43]/55 p-4">
          <form
            className="w-full max-w-md rounded-card bg-white p-6 shadow-pop"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              router.post(
                "/sales/invoices/person",
                { name: newPerson.name, phone: newPerson.phone },
                {
                  preserveState: true,
                  preserveScroll: true,
                  only: ["people", "flash"],
                  onSuccess: (page) => {
                    const flash = (page.props as { flash?: { createdPersonId?: number } }).flash;
                    const id = flash?.createdPersonId;
                    if (id) form.setData("person_id", String(id));
                    setPersonModal(false);
                    setNewPerson({ name: "", phone: "" });
                    toast.push({ tone: "success", title: "Customer added" });
                  },
                },
              );
            }}
          >
            <h3 className="text-lg font-semibold">New customer</h3>
            <Field label="Name" htmlFor="invoice-new-person-name" className="mt-4">
              <Input
                id="invoice-new-person-name"
                value={newPerson.name}
                onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                required
                autoFocus
              />
            </Field>
            <Field label="Phone" htmlFor="invoice-new-person-phone" className="mt-2">
              <Input
                id="invoice-new-person-phone"
                value={newPerson.phone}
                onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
              />
            </Field>
            <div className="mt-4 flex justify-end gap-2">
              <OutlineButton type="button" onClick={() => setPersonModal(false)}>
                Cancel
              </OutlineButton>
              <PrimaryButton type="submit" processing={mutationBusy}>
                Save person
              </PrimaryButton>
            </div>
          </form>
        </div>
      ) : null}

      <QuickAddProductModal
        open={productModalLineKey !== null}
        inertiaOnly={["products", "flash"]}
        onClose={() => setProductModalLineKey(null)}
        onCreated={(id) => {
          const lineKey = productModalLineKey;
          setProductModalLineKey(null);
          if (!lineKey) return;
          updateLine(lineKey, { product_id: id, line_type: "bag" });
          toast.push({ tone: "success", title: "Product added" });
        }}
      />
    </>
  );
}
