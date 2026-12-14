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
import { bagsModeBlockedHint, bagsToKg, usableKgPerBag, type QtyMode } from "@/lib/bagQuantity";
import { formatKg, formatKgQty, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { parseNumericInput } from "@/lib/numericInput";
import { todayIsoDate } from "@/rawPlastic/utils";
import { QuickAddProductModal } from "@/components/masters/QuickAddProductModal";
import type {
  OrderDetail,
  SalesDanaOption,
  SalesLineType,
  SalesPersonOption,
  SalesProductOption,
} from "./salesMysqlTypes";

type Line = {
  key: string;
  line_type: SalesLineType;
  product_id: number | "";
  dana_key: string;
  dana_category_id: number | "";
  color: string;
  qty_mode: QtyMode;
  bag_count: number | string;
  qty_kg: number | string;
  rate_per_kg: number | string;
};

type Props = {
  order: OrderDetail | null;
  people: SalesPersonOption[];
  products: SalesProductOption[];
  danaOptions?: SalesDanaOption[];
  availableByProduct: Record<number, number>;
};

function newKey() {
  return `oline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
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

export function OrderFormMysql({ order, people, products, danaOptions = [], availableByProduct }: Props) {
  const toast = useToast();
  const mutationBusy = useMutationBusy();
  const locked = order?.status === "posted" || order?.status === "cancelled";
  const [personModal, setPersonModal] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", phone: "" });
  const [confirmPost, setConfirmPost] = useState(false);
  const [productModalLineKey, setProductModalLineKey] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>(
    order?.lines.length
      ? order.lines.map((line) => ({
          key: String(line.id ?? newKey()),
          line_type: (line.lineType ?? "bag") as SalesLineType,
          product_id: line.productId ?? "",
          dana_key: danaKeyOf(line.danaCategoryId, line.color),
          dana_category_id: line.danaCategoryId ?? "",
          color: line.color ?? "",
          qty_mode: "kg",
          bag_count: "",
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
        }))
      : [emptyLine()],
  );

  const form = useForm({
    order_date: order?.date ?? todayIsoDate(),
    expected_delivery_date: order?.expectedDeliveryDate ?? "",
    person_id: order?.personId ? String(order.personId) : "",
    discount: order?.discount != null ? String(order.discount) : "",
    post: false,
  });

  const totals = useMemo(() => {
    const totalKg = lines.reduce((sum, line) => sum + (Number(line.qty_kg) || 0), 0);
    const subtotal = lines.reduce(
      (sum, line) => sum + (Number(line.qty_kg) || 0) * (Number(line.rate_per_kg) || 0),
      0,
    );
    const discount = Number(form.data.discount) || 0;
    return { totalKg, subtotal, total: Math.max(subtotal - discount, 0) };
  }, [lines, form.data.discount]);

  const formError = (form.errors as Record<string, string | undefined>).form;

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      expected_delivery_date: data.expected_delivery_date || null,
      discount: Number(data.discount) || 0,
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
                qty_kg: Number(line.qty_kg) || 0,
                rate_per_kg: Number(line.rate_per_kg) || 0,
              }
            : {
                line_type: "bag",
                product_id: Number(line.product_id),
                qty_kg: Number(line.qty_kg) || 0,
                rate_per_kg: Number(line.rate_per_kg) || 0,
              },
        ),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save order" }) };
    if (order) {
      form.put(`/sales/orders/${order.id}`, options);
    } else {
      form.post("/sales/orders", options);
    }
  };

  return (
    <>
      <FormPage
        title={order ? `Edit ${order.number}` : "New customer order"}
        description="Orders are commercial records only. Finished bag and Dana stock are reduced when you post a sales invoice."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Orders", href: "/sales/orders" },
          { label: order ? order.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/sales/orders/${order?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/orders">Cancel</OutlineButton>
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
                Post order
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Header">
          <FormField
            id="order-date"
            label="Order date"
            type="date"
            required
            disabled={locked}
            value={form.data.order_date}
            onChange={(event) => form.setData("order_date", event.target.value)}
          />
          <FormField
            id="expected-delivery"
            label="Expected delivery"
            type="date"
            disabled={locked}
            value={form.data.expected_delivery_date || ""}
            onChange={(event) => form.setData("expected_delivery_date", event.target.value)}
          />
          <Field label="Customer" htmlFor="person" required>
            <SelectWithAdd addLabel="Add person" disabled={locked} onAdd={() => setPersonModal(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked}
                onChange={(event) => form.setData("person_id", event.target.value)}
              >
                <option value="">Select customer</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
        </FormSection>

        <FormSection
          title="Lines"
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setLines((current) => [...current, emptyLine()])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => {
              const kgPerBag = lineKgPerBag(line, products, danaOptions);
              const hasSelection =
                line.line_type === "dana" ? Boolean(line.dana_key) : Boolean(line.product_id);
              const bagsBlocked = kgPerBag == null;
              const bagsHint = bagsBlocked
                ? bagsModeBlockedHint(line.line_type === "dana" ? "dana" : "bag", hasSelection)
                : `${formatKg(kgPerBag)} KG per bag`;

              return (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Field label={`Type ${index + 1}`} htmlFor={`t-${line.key}`} required>
                    <Select
                      id={`t-${line.key}`}
                      value={line.line_type}
                      disabled={locked}
                      onChange={(event) =>
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  line_type: event.target.value as SalesLineType,
                                  product_id: "",
                                  dana_key: "",
                                  dana_category_id: "",
                                  color: "",
                                  qty_mode: "kg",
                                  bag_count: "",
                                }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="bag">Finished Bags</option>
                      <option value="dana">Dana</option>
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-4">
                  <Field
                    label={line.line_type === "dana" ? `Dana ${index + 1}` : `Product ${index + 1}`}
                    htmlFor={`p-${line.key}`}
                    required
                  >
                    {line.line_type === "dana" ? (
                      <Select
                        id={`p-${line.key}`}
                        value={line.dana_key}
                        disabled={locked}
                        onChange={(event) => {
                          const option = danaOptions.find((entry) => entry.key === event.target.value);
                          const nextKg = usableKgPerBag(option?.kgPerBag);
                          setLines((current) =>
                            current.map((entry) =>
                              entry.key === line.key
                                ? {
                                    ...entry,
                                    dana_key: event.target.value,
                                    dana_category_id: option?.categoryId ?? "",
                                    color: option?.color ?? "",
                                    qty_mode: nextKg == null ? "kg" : entry.qty_mode,
                                    bag_count: nextKg == null ? "" : entry.bag_count,
                                    qty_kg:
                                      entry.qty_mode === "bags" && nextKg != null && parseNumericInput(String(entry.bag_count)) > 0
                                        ? bagsToKg(parseNumericInput(String(entry.bag_count)), nextKg)
                                        : entry.qty_kg,
                                  }
                                : entry,
                            ),
                          );
                        }}
                      >
                        <option value="">Select Dana</option>
                        {danaOptions.map((option) => (
                          <option key={option.key} value={option.key}>
                            {option.categoryName ?? "Dana"}
                            {option.color ? ` — ${option.color}` : ""} · {formatKgQty(option.availableKg)}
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
                            setLines((current) =>
                              current.map((entry) =>
                                entry.key === line.key
                                  ? {
                                      ...entry,
                                      product_id: productId,
                                      qty_mode: nextKg == null ? "kg" : entry.qty_mode,
                                      bag_count: nextKg == null ? "" : entry.bag_count,
                                      qty_kg:
                                        entry.qty_mode === "bags" && nextKg != null && parseNumericInput(String(entry.bag_count)) > 0
                                          ? bagsToKg(parseNumericInput(String(entry.bag_count)), nextKg)
                                          : entry.qty_kg,
                                    }
                                  : entry,
                              ),
                            );
                          }}
                        >
                          <option value="">Select product</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name} ({formatKgQty(availableByProduct[product.id] ?? 0)})
                            </option>
                          ))}
                        </Select>
                      </SelectWithAdd>
                    )}
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Qty mode" htmlFor={`m-${line.key}`}>
                    <Select
                      id={`m-${line.key}`}
                      value={line.qty_mode}
                      disabled={locked}
                      onChange={(event) => {
                        const mode = event.target.value as QtyMode;
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  qty_mode: mode,
                                  bag_count: mode === "kg" ? "" : entry.bag_count,
                                  qty_kg: mode === "bags" && bagsBlocked ? "" : entry.qty_kg,
                                }
                              : entry,
                          ),
                        );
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
                        label="Bags"
                        type="text"
                        inputMode="decimal"
                        min="0"
                        step="0.001"
                        disabled={locked || bagsBlocked}
                        hint={`= ${formatKg(Number(line.qty_kg) || 0)} KG`}
                        value={line.bag_count || ""}
                        onChange={(event) => {
                          const bags = parseNumericInput(event.target.value);
                          const nextKg = kgPerBag != null && bags > 0 ? bagsToKg(bags, kgPerBag) : "";
                          setLines((current) =>
                            current.map((entry) =>
                              entry.key === line.key
                                ? { ...entry, bag_count: event.target.value, qty_kg: nextKg === "" ? "" : nextKg }
                                : entry,
                            ),
                          );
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
                      label="KG"
                      type="text"
                      inputMode="decimal"
                      min="0"
                      step="0.001"
                      disabled={locked}
                      value={line.qty_kg || ""}
                      onChange={(event) =>
                        setLines((current) =>
                          current.map((entry) =>
                            entry.key === line.key ? { ...entry, qty_kg: event.target.value, bag_count: "" } : entry,
                          ),
                        )
                      }
                    />
                  </div>
                )}
                <div className="md:col-span-3">
                  <FormField
                    id={`r-${line.key}`}
                    label="Rate / KG"
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.rate_per_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, rate_per_kg: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked || lines.length === 1}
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

        <FormField
          id="discount"
          label="Discount"
          type="text" inputMode="decimal"
          min="0"
          step="0.01"
          disabled={locked}
          value={form.data.discount || ""}
          onChange={(event) => form.setData("discount", event.target.value)}
        />

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-3">
          <p className="text-sm">
            KG <span className="block font-semibold tabular-nums">{formatKg(totals.totalKg)}</span>
          </p>
          <p className="text-sm">
            Subtotal <span className="block font-semibold tabular-nums">{formatPkr(totals.subtotal)}</span>
          </p>
          <p className="text-sm">
            Total <span className="block font-semibold tabular-nums">{formatPkr(totals.total)}</span>
          </p>
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this order?"
        description="Posting confirms the commercial order. It does not move finished stock."
        confirmLabel="Post order"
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
                "/sales/orders/person",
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
            <Field label="Name" htmlFor="order-new-person-name" className="mt-4">
              <Input
                id="order-new-person-name"
                value={newPerson.name}
                onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                required
                autoFocus
              />
            </Field>
            <Field label="Phone" htmlFor="order-new-person-phone" className="mt-2">
              <Input
                id="order-new-person-phone"
                value={newPerson.phone}
                onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
              />
            </Field>
            <div className="mt-4 flex justify-end gap-2">
              <OutlineButton type="button" onClick={() => setPersonModal(false)}>
                Cancel
              </OutlineButton>
              <PrimaryButton type="submit" processing={mutationBusy}>Save person</PrimaryButton>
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
          setLines((current) =>
            current.map((entry) => (entry.key === lineKey ? { ...entry, product_id: id } : entry)),
          );
          toast.push({ tone: "success", title: "Product added" });
        }}
      />
    </>
  );
}
