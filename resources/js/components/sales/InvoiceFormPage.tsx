"use client";

import { useMemo, useState } from "react";
import { useAppRouter as useRouter, useAppSearchParams as useSearchParams } from "@/lib/inertia-navigation";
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
import { blankInvoiceLine, invoiceTotals, withLineAmount } from "@/sales/utils";
import type { InvoiceLine } from "@/sales/types";
import { bagProductName } from "@/bags/utils";
import { formatKg, formatRs } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

export function InvoiceFormPage({ invoiceId }: { invoiceId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const orderParam = params.get("order");
  const toast = useToast();
  const { state, saveSalesInvoice, invoiceById, orderById, persistenceNote } = useFactoryStore();
  const existing = invoiceId ? invoiceById(invoiceId) : undefined;
  const fromOrder = !existing && orderParam ? orderById(orderParam) : undefined;
  const products = state.bagProducts.filter((product) => product.active);

  const [date, setDate] = useState(existing?.date ?? fromOrder?.date ?? todayIsoDate());
  const [personId, setPersonId] = useState(existing?.personId ?? fromOrder?.personId ?? "");
  const [orderId] = useState(existing?.orderId ?? fromOrder?.id ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [discount, setDiscount] = useState(String(existing?.discount ?? fromOrder?.discount ?? 0));
  const [receivedAmount, setReceivedAmount] = useState(String(existing?.receivedAmount ?? 0));
  const [lines, setLines] = useState<InvoiceLine[]>(
    existing?.lines?.length
      ? existing.lines
      : fromOrder?.lines?.length
        ? fromOrder.lines.map((line) => ({ ...line, id: blankInvoiceLine(line.productId).id }))
        : [
            withLineAmount({
              ...blankInvoiceLine("prod_abha"),
              productId: "prod_abha",
              qtyKg: 100,
              ratePerKg: 500,
            }),
          ],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);
  const locked = existing?.status === "posted" || existing?.status === "cancelled";
  const totals = useMemo(
    () => invoiceTotals(lines, Number(discount) || 0, Number(receivedAmount) || 0),
    [lines, discount, receivedAmount],
  );

  const persist = (status: "draft" | "posted") => {
    const result = saveSalesInvoice({
      id: existing?.id,
      date,
      personId,
      orderId: orderId || undefined,
      notes,
      lines,
      discount: Number(discount) || 0,
      receivedAmount: Number(receivedAmount) || 0,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save invoice", description: result.errors[0] });
      return;
    }
    toast.push({
      tone: "success",
      title: status === "posted" ? "Invoice posted" : "Draft saved",
      description: `${result.invoice.number}. Finished stock and Khata updated once. ${persistenceNote}`,
    });
    router.push(`/sales/invoices/${result.invoice.id}`);
  };

  if (invoiceId && !existing) {
    return (
      <FormPage title="Invoice not found" breadcrumbs={[{ label: "Invoices", href: "/sales/invoices" }]}>
        <OutlineButton href="/sales/invoices">Back</OutlineButton>
      </FormPage>
    );
  }

  return (
    <>
      <FormPage
        title={existing ? `Edit ${existing.number}` : "New sales invoice"}
        description="Posting reduces finished KG and posts receivable/receipt in Khata. Further receipts use Payments — not a second invoice post."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Sales Invoices", href: "/sales/invoices" },
          { label: existing ? existing.number : "New" },
        ]}
        errorSummary={
          errors.length ? (
            <ul className="list-disc space-y-1 pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          ) : null
        }
        footer={
          locked ? (
            <OutlineButton href={`/sales/invoices/${existing?.id}`}>Back</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/invoices">Cancel</OutlineButton>
              <SecondaryButton type="button" onClick={() => persist("draft")}>Save draft</SecondaryButton>
              <PrimaryButton type="button" onClick={() => setConfirmPost(true)}>Post invoice</PrimaryButton>
            </>
          )
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        {orderId ? <p className="text-sm text-brand-muted">Linked order: {orderById(orderId)?.number ?? orderId}</p> : null}
        <FormSection title="Invoice header">
          <FormField id="inv-date" label="Invoice date" type="date" required value={date} disabled={locked} onChange={(e) => setDate(e.target.value)} />
          <PersonPicker value={personId} onChange={setPersonId} roleFilter="customer" label="Customer" />
          <FormField id="disc" label="Discount" type="number" min="0" step="0.01" value={discount} disabled={locked} onChange={(e) => setDiscount(e.target.value)} />
          <FormField id="recv" label="Received amount" type="number" min="0" step="0.01" value={receivedAmount} disabled={locked} onChange={(e) => setReceivedAmount(e.target.value)} hint="Optional partial payment on this invoice only." />
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="inv-notes">
              <Textarea id="inv-notes" value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
        </FormSection>
        <FormSection
          title="Lines"
          actions={
            locked ? null : (
              <OutlineButton type="button" size="sm" onClick={() => setLines((c) => [...c, blankInvoiceLine(products[0]?.id)])}>
                <Plus className="h-4 w-4" /> Add line
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {lines.map((line, index) => {
              const stock = state.finishedLots.find((lot) => lot.productId === line.productId);
              return (
                <div key={line.id} className="grid gap-3 rounded-xl border border-brand-border bg-[#f8fafc] p-3 md:grid-cols-12">
                  <div className="md:col-span-4">
                    <Field label={`Product ${index + 1}`} htmlFor={`ip-${line.id}`} required>
                      <Select
                        id={`ip-${line.id}`}
                        value={line.productId}
                        disabled={locked}
                        onChange={(e) => setLines((c) => c.map((row) => (row.id === line.id ? { ...row, productId: e.target.value } : row)))}
                      >
                        <option value="">Select</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>{product.name}</option>
                        ))}
                      </Select>
                    </Field>
                    <p className="mt-1 text-xs text-brand-muted">
                      Available: {formatKg(stock?.availableKg ?? 0)} KG
                    </p>
                  </div>
                  <div className="md:col-span-2">
                    <FormField
                      id={`iq-${line.id}`}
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
                      id={`ir-${line.id}`}
                      label="Rate"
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
                    <FormField id={`ia-${line.id}`} label="Amount" readOnly value={formatRs(line.amount)} />
                  </div>
                  <div className="flex items-end md:col-span-2">
                    <OutlineButton type="button" className="w-full" disabled={locked || lines.length === 1} onClick={() => setLines((c) => c.filter((row) => row.id !== line.id))}>
                      <Trash2 className="h-4 w-4" />
                    </OutlineButton>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>
        <FormSection title="Totals">
          <FormField id="it-kg" label="Total KG" readOnly value={formatKg(totals.totalKg)} />
          <FormField id="it-sub" label="Subtotal" readOnly value={formatRs(totals.subtotal)} />
          <FormField id="it-tot" label="Total" readOnly value={formatRs(totals.totalAmount)} />
          <FormField id="it-out" label="Outstanding" readOnly value={formatRs(totals.outstandingAmount)} />
        </FormSection>
      </FormPage>
      <ConfirmationDialog
        open={confirmPost}
        title="Post this sales invoice?"
        description={`Will sell ${formatKg(totals.totalKg)} KG (${lines.map((l) => bagProductName(state.bagProducts, l.productId)).join(", ")}) and post Khata once.`}
        confirmLabel="Post invoice"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => { setConfirmPost(false); persist("posted"); }}
      />
    </>
  );
}
