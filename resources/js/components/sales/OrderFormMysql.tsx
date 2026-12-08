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
import { formatKg, formatKgQty, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import { QuickAddProductModal } from "@/components/masters/QuickAddProductModal";
import type { OrderDetail, SalesPersonOption, SalesProductOption } from "./salesMysqlTypes";

type Line = { key: string; product_id: number | ""; qty_kg: number | string; rate_per_kg: number | string };

type Props = {
  order: OrderDetail | null;
  people: SalesPersonOption[];
  products: SalesProductOption[];
  availableByProduct: Record<number, number>;
};

function newKey() {
  return `oline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function OrderFormMysql({ order, people, products, availableByProduct }: Props) {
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
          product_id: line.productId,
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
        }))
      : [{ key: newKey(), product_id: "", qty_kg: "", rate_per_kg: "" }],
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
        .filter((line) => line.product_id && Number(line.qty_kg) > 0)
        .map((line) => ({
          product_id: Number(line.product_id),
          qty_kg: Number(line.qty_kg) || 0,
          rate_per_kg: Number(line.rate_per_kg) || 0,
        })),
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
        description="Orders are commercial records only. Finished stock is reduced when you post a sales invoice."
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
                onClick={() => setLines((current) => [...current, { key: newKey(), product_id: "", qty_kg: "", rate_per_kg: "" }])}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-5">
                  <Field label={`Product ${index + 1}`} htmlFor={`p-${line.key}`} required>
                    <SelectWithAdd
                      addLabel="Add product"
                      disabled={locked}
                      onAdd={() => setProductModalLineKey(line.key)}
                    >
                      <Select
                        id={`p-${line.key}`}
                        value={line.product_id}
                        disabled={locked}
                        onChange={(event) =>
                          setLines((current) =>
                            current.map((entry) =>
                              entry.key === line.key
                                ? { ...entry, product_id: event.target.value ? Number(event.target.value) : "" }
                                : entry,
                            ),
                          )
                        }
                      >
                        <option value="">Select product</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} ({formatKgQty(availableByProduct[product.id] ?? 0)})
                          </option>
                        ))}
                      </Select>
                    </SelectWithAdd>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`q-${line.key}`}
                    label="KG"
                    type="text" inputMode="decimal"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`r-${line.key}`}
                    label="Rate / KG"
                    type="text" inputMode="decimal"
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
            ))}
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
