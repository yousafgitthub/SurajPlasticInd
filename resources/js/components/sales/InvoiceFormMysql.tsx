import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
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
import { formatKg, formatPkr } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import type {
  InvoiceDetail,
  OrderFromInvoice,
  SalesPersonOption,
  SalesProductOption,
} from "./salesMysqlTypes";

type Line = { key: string; product_id: number | ""; qty_kg: number; rate_per_kg: number };

type Props = {
  invoice: InvoiceDetail | null;
  fromOrder: OrderFromInvoice | null;
  people: SalesPersonOption[];
  products: SalesProductOption[];
  availableByProduct: Record<number, number>;
};

function newKey() {
  return `iline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function InvoiceFormMysql({ invoice, fromOrder, people, products, availableByProduct }: Props) {
  const toast = useToast();
  const locked = invoice?.status === "posted" || invoice?.status === "cancelled";
  const [personName, setPersonName] = useState("");
  const [confirmPost, setConfirmPost] = useState(false);
  const sourceLines: Line[] = invoice?.lines.length
    ? invoice.lines.map((line) => ({
        key: String(line.id ?? newKey()),
        product_id: line.productId,
        qty_kg: line.qtyKg,
        rate_per_kg: line.ratePerKg,
      }))
    : fromOrder?.lines.length
      ? fromOrder.lines.map((line) => ({
          key: newKey(),
          product_id: line.productId,
          qty_kg: line.qtyKg,
          rate_per_kg: line.ratePerKg,
        }))
      : [{ key: newKey(), product_id: "", qty_kg: 0, rate_per_kg: 0 }];
  const [lines, setLines] = useState<Line[]>(sourceLines);

  const form = useForm({
    invoice_date: invoice?.date ?? fromOrder?.date ?? todayIsoDate(),
    person_id: invoice?.personId ? String(invoice.personId) : fromOrder?.personId ? String(fromOrder.personId) : "",
    order_id: invoice?.orderId ? String(invoice.orderId) : fromOrder?.id ? String(fromOrder.id) : "",
    notes: invoice?.notes ?? fromOrder?.notes ?? "",
    discount: invoice?.discount ?? fromOrder?.discount ?? 0,
    received_amount: invoice?.receivedAmount ?? 0,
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
      post,
      lines: lines
        .filter((line) => line.product_id && line.qty_kg > 0)
        .map((line) => ({
          product_id: Number(line.product_id),
          qty_kg: line.qty_kg,
          rate_per_kg: line.rate_per_kg,
        })),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save invoice" }) };
    if (invoice) {
      form.put(`/sales/invoices/${invoice.id}`, options);
    } else {
      form.post("/sales/invoices", options);
    }
  };

  const addCustomer = () => {
    if (!personName.trim()) return;
    router.post("/sales/invoices/person", { name: personName.trim() }, { preserveScroll: true, onSuccess: () => setPersonName("") });
  };

  return (
    <>
      <FormPage
        title={invoice ? `Edit ${invoice.number}` : fromOrder ? `Invoice from ${fromOrder.number}` : "New sales invoice"}
        description="Posting consumes finished bag stock and creates a customer receivable. Waste is never sold from this screen."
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
              <SecondaryButton type="button" disabled={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" disabled={form.processing} onClick={() => setConfirmPost(true)}>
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
          <Field label="Customer" htmlFor="person" required>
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
                  {person.phone ? ` · ${person.phone}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          {locked ? null : (
            <div className="sm:col-span-2 flex gap-2">
              <FormField
                id="new-customer"
                label="Add customer"
                value={personName}
                onChange={(event) => setPersonName(event.target.value)}
                placeholder="Name"
              />
              <div className="flex items-end">
                <OutlineButton type="button" onClick={addCustomer}>
                  Add
                </OutlineButton>
              </div>
            </div>
          )}
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="inv-notes">
              <Textarea
                id="inv-notes"
                disabled={locked}
                value={form.data.notes ?? ""}
                onChange={(event) => form.setData("notes", event.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Lines"
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() => setLines((current) => [...current, { key: newKey(), product_id: "", qty_kg: 0, rate_per_kg: 0 }])}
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
                          {product.name} · {formatKg(availableByProduct[product.id] ?? 0)} KG
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`q-${line.key}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qty_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, qty_kg: Number(event.target.value) || 0 } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <FormField
                    id={`r-${line.key}`}
                    label="Rate / KG"
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.rate_per_kg || ""}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, rate_per_kg: Number(event.target.value) || 0 } : entry,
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
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Amounts">
          <FormField
            id="discount"
            label="Discount"
            type="number"
            min="0"
            step="0.01"
            disabled={locked}
            value={form.data.discount || ""}
            onChange={(event) => form.setData("discount", Number(event.target.value) || 0)}
          />
          <FormField
            id="received"
            label="Received now"
            type="number"
            min="0"
            step="0.01"
            disabled={locked}
            value={form.data.received_amount || ""}
            onChange={(event) => form.setData("received_amount", Number(event.target.value) || 0)}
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
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
      />
    </>
  );
}
