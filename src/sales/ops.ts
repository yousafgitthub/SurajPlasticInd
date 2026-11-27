import type { FactoryState } from "@/factory/state";
import type { PaymentDocument, SalesInvoice } from "./types";
import { bagProductName } from "@/bags/utils";
import { KG_EPS, newId, nowIso, outstandingOf, roundKg, roundMoney } from "@/rawPlastic/utils";
import { paymentStatusOf } from "./utils";

export function applySalesInvoicePost(state: FactoryState, invoice: SalesInvoice) {
  const at = invoice.postedAt ?? nowIso();

  for (const line of invoice.lines) {
    const lot = state.finishedLots.find((entry) => entry.productId === line.productId);
    if (!lot || lot.availableKg + KG_EPS < line.qtyKg) {
      throw new Error(`Insufficient finished stock for ${bagProductName(state.bagProducts, line.productId)}.`);
    }
    lot.availableKg = roundKg(lot.availableKg - line.qtyKg);
    lot.soldKg = roundKg(lot.soldKg + line.qtyKg);
    lot.lastMovementAt = at;
    state.finishedMovements.push({
      id: newId("fmov"),
      lotId: lot.id,
      type: "sale_out",
      qtyKg: -line.qtyKg,
      at,
      referenceType: "sale",
      referenceId: invoice.id,
      note: `${invoice.number} sold ${bagProductName(state.bagProducts, line.productId)}`,
    });
  }

  if (invoice.totalAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: invoice.personId,
      date: invoice.date,
      type: "receivable",
      amount: invoice.totalAmount,
      referenceType: "sales_invoice",
      referenceId: invoice.id,
      note: `Receivable for ${invoice.number}`,
      createdAt: at,
    });
  }
  // Initial cash on invoice posts as receipt once — further payments use PaymentDocument.
  if (invoice.receivedAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: invoice.personId,
      date: invoice.date,
      type: "receipt",
      amount: invoice.receivedAmount,
      referenceType: "sales_invoice",
      referenceId: invoice.id,
      note: `Receipt on ${invoice.number}`,
      createdAt: at,
    });
  }
}

export function reverseSalesInvoicePost(state: FactoryState, invoice: SalesInvoice) {
  // Only reverse khata rows created by the invoice itself (not payment_doc allocations).
  state.khata = state.khata.filter(
    (entry) => !(entry.referenceType === "sales_invoice" && entry.referenceId === invoice.id),
  );

  const moves = state.finishedMovements.filter(
    (entry) => entry.referenceType === "sale" && entry.referenceId === invoice.id,
  );
  for (const move of moves) {
    const lot = state.finishedLots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    if (move.type === "sale_out") {
      lot.soldKg = roundKg(Math.max(lot.soldKg + move.qtyKg, 0));
    }
    lot.lastMovementAt = nowIso();
  }
  state.finishedMovements = state.finishedMovements.filter(
    (entry) => !(entry.referenceType === "sale" && entry.referenceId === invoice.id),
  );
}

export function applyPaymentDocumentPost(state: FactoryState, doc: PaymentDocument) {
  const at = doc.postedAt ?? nowIso();
  state.khata.push({
    id: newId("khata"),
    personId: doc.personId,
    date: doc.date,
    type: doc.direction === "in" ? "receipt" : "payment",
    amount: doc.amount,
    referenceType: "payment_doc",
    referenceId: doc.id,
    note: `${doc.number} ${doc.direction === "in" ? "receipt" : "payment"} (${doc.method})`,
    createdAt: at,
  });

  for (const allocation of doc.allocations) {
    if (allocation.targetType === "sales_invoice") {
      const invoice = state.salesInvoices.find((entry) => entry.id === allocation.targetId);
      if (!invoice || invoice.status !== "posted") continue;
      invoice.receivedAmount = roundMoney(invoice.receivedAmount + allocation.amount);
      invoice.outstandingAmount = outstandingOf(invoice.totalAmount, invoice.receivedAmount);
      invoice.paymentStatus = paymentStatusOf(invoice.totalAmount, invoice.receivedAmount);
      invoice.updatedAt = at;
    } else if (allocation.targetType === "plastic_receipt") {
      const receipt = state.receipts.find((entry) => entry.id === allocation.targetId);
      if (!receipt || receipt.status !== "posted") continue;
      receipt.paidAmount = roundMoney(receipt.paidAmount + allocation.amount);
      receipt.outstandingAmount = outstandingOf(receipt.totalAmount, receipt.paidAmount);
      receipt.updatedAt = at;
    } else if (allocation.targetType === "dana_purchase") {
      const purchase = state.danaPurchases.find((entry) => entry.id === allocation.targetId);
      if (!purchase || purchase.status !== "posted") continue;
      purchase.paidAmount = roundMoney(purchase.paidAmount + allocation.amount);
      purchase.outstandingAmount = outstandingOf(purchase.totalAmount, purchase.paidAmount);
      purchase.updatedAt = at;
    }
  }
}

export function reversePaymentDocumentPost(state: FactoryState, doc: PaymentDocument) {
  state.khata = state.khata.filter(
    (entry) => !(entry.referenceType === "payment_doc" && entry.referenceId === doc.id),
  );
  const at = nowIso();
  for (const allocation of doc.allocations) {
    if (allocation.targetType === "sales_invoice") {
      const invoice = state.salesInvoices.find((entry) => entry.id === allocation.targetId);
      if (!invoice) continue;
      invoice.receivedAmount = roundMoney(Math.max(invoice.receivedAmount - allocation.amount, 0));
      invoice.outstandingAmount = outstandingOf(invoice.totalAmount, invoice.receivedAmount);
      invoice.paymentStatus = paymentStatusOf(invoice.totalAmount, invoice.receivedAmount);
      invoice.updatedAt = at;
    } else if (allocation.targetType === "plastic_receipt") {
      const receipt = state.receipts.find((entry) => entry.id === allocation.targetId);
      if (!receipt) continue;
      receipt.paidAmount = roundMoney(Math.max(receipt.paidAmount - allocation.amount, 0));
      receipt.outstandingAmount = outstandingOf(receipt.totalAmount, receipt.paidAmount);
      receipt.updatedAt = at;
    } else if (allocation.targetType === "dana_purchase") {
      const purchase = state.danaPurchases.find((entry) => entry.id === allocation.targetId);
      if (!purchase) continue;
      purchase.paidAmount = roundMoney(Math.max(purchase.paidAmount - allocation.amount, 0));
      purchase.outstandingAmount = outstandingOf(purchase.totalAmount, purchase.paidAmount);
      purchase.updatedAt = at;
    }
  }
}
