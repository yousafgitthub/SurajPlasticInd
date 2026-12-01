"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { PersonPicker } from "@/components/people/PersonPicker";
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
import { blankOrderLine, orderTotals, withLineAmount } from "@/sales/utils";
import type { OrderLine } from "@/sales/types";
import { formatKg, formatKgQty, formatRs } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

export function OrderFormPage({ orderId }: { orderId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const { state, saveCustomerOrder, orderById, persistenceNote } = useFactoryStore();
  const existing = orderId ? orderById(orderId) : undefined;
  const products = state.bagProducts.filter((product) => product.active);
  const availableByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    for (const lot of state.finishedLots) {
      map[lot.productId] = lot.availableKg;
    }
    return map;
  }, [state.finishedLots]);

  const [date, setDate] = useState(existing?.date ?? todayIsoDate());
  const [personId, setPersonId] = useState(existing?.personId ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [discount, setDiscount] = useState(String(existing?.discount ?? 0));
  const [lines, setLines] = useState<OrderLine[]>(
    existing?.lines?.length ? existing.lines : [blankOrderLine(products[0]?.id)],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);
  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const totals = useMemo(() => orderTotals(lines, Number(discount) || 0), [lines, discount]);

  const persist = (status: "draft" | "posted") => {
    const result = saveCustomerOrder({
      id: existing?.id,
      date,
      personId,
      notes,
      lines,
      discount: Number(discount) || 0,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save order", description: result.errors[0] });
      return;
    }
    toast.push({
      tone: "success",
      title: status === "posted" ? "Order posted" : "Draft saved",
      description: `${result.order.number}. Stock is not reserved until invoiced. ${persistenceNote}`,
    });
    router.push(`/sales/orders/${result.order.id}`);
  };

  if (orderId && !existing) {
    return (
      <FormPage title="Order not found" breadcrumbs={[{ label: "Home", href: "/" }, { label: "Orders", href: "/sales/orders" }]}>
        <OutlineButton href="/sales/orders">Back</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New customer order"}
        description="KG, rate, and money on the order are commercial terms. Finished stock moves only on a sales invoice."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Customer Orders", href: "/sales/orders" },
          { label: existing ? existing.number : "New" },
        ]}
        errorSummary={
          errors.length ? (
            <ul className="list-disc space-y-1 pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          ) : null
        }
        footer={
          locked ? (
            <OutlineButton href={`/sales/orders/${existing?.id}`}>Back</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/orders">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>Save draft</SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>Post order</PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <FormSection title="Order header">
          <FormField id="order-date" label="Order date" type="date" required value={date} disabled={locked} onChange={(e) => setDate(e.target.value)} />
          <PersonPicker value={personId} onChange={setPersonId} roleFilter="customer" label="Customer" />
          <FormField id="discount" label="Discount" type="number" min="0" step="0.01" value={discount} disabled={locked} onChange={(e) => setDiscount(e.target.value)} />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="order-notes">
              <Textarea id="order-notes" value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
        </FormSection>
        <FormSection
          title="Product lines"
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setLines((c) => [...c, blankOrderLine(products[0]?.id)])}>
                <Plus className="h-4 w-4" /> Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => (
              <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <Field label={`Product ${index + 1}`} htmlFor={`p-${line.id}`} required>
                    <Select
                      id={`p-${line.id}`}
                      value={line.productId}
                      disabled={locked}
                      onChange={(e) =>
                        setLines((c) => c.map((row) => (row.id === line.id ? { ...row, productId: e.target.value } : row)))
                      }
                    >
                      <option value="">Select</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({formatKgQty(availableByProduct[product.id] ?? 0)})
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`q-${line.id}`}
                    label="KG"
                    type="number"
                    min="0"
                    step="0.001"
                    disabled={locked}
                    value={line.qtyKg || ""}
                    onChange={(e) => {
                      const qtyKg = Number(e.target.value) || 0;
                      setLines((c) => c.map((row) => (row.id === line.id ? withLineAmount({ ...row, qtyKg }) : row)));
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField
                    id={`r-${line.id}`}
                    label="Rate / KG"
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.ratePerKg || ""}
                    onChange={(e) => {
                      const ratePerKg = Number(e.target.value) || 0;
                      setLines((c) => c.map((row) => (row.id === line.id ? withLineAmount({ ...row, ratePerKg }) : row)));
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <FormField id={`a-${line.id}`} label="Subtotal" readOnly value={formatRs(line.amount)} />
                </div>
                <div className="flex items-end md:col-span-2">
                  <OutlineButton type="button" className="w-full" disabled={locked || lines.length === 1} onClick={() => setLines((c) => c.filter((row) => row.id !== line.id))}>
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>
        <FormSection title="Totals">
          <FormField id="t-kg" label="Total KG" readOnly value={formatKg(totals.totalKg)} />
          <FormField id="t-sub" label="Subtotal" readOnly value={formatRs(totals.subtotal)} />
          <FormField id="t-tot" label="Total" readOnly value={formatRs(totals.totalAmount)} />
        </FormSection>
      </FormPage>
      <ConfirmationDialog
        open={confirmPost}
        title="Post this order?"
        description="Confirms the commercial order. Finished stock is not reduced until you post a sales invoice."
        confirmLabel="Post order"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => { setConfirmPost(false); persist("posted"); }}
      />
    </>
  );
}
