import { createRoot, type Root } from "react-dom/client";
import type { InvoiceDetail, SalesInvoiceReceipt } from "./salesMysqlTypes";
import { SalesThermalReceipt } from "./SalesThermalReceipt";

const THERMAL_PRINT_STYLE_ID = "thermal-print-page-style";

function attachThermalPageStyle(): void {
  if (document.getElementById(THERMAL_PRINT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = THERMAL_PRINT_STYLE_ID;
  style.media = "print";
  style.textContent = "@page { size: 80mm auto; margin: 2mm; }";
  document.head.appendChild(style);
}

function detachThermalPageStyle(): void {
  document.getElementById(THERMAL_PRINT_STYLE_ID)?.remove();
}

function beginThermalPrint(): void {
  document.documentElement.classList.add("printing-thermal-receipt");
  document.body.classList.add("printing-thermal-receipt");
  attachThermalPageStyle();
}

function endThermalPrint(): void {
  document.documentElement.classList.remove("printing-thermal-receipt");
  document.body.classList.remove("printing-thermal-receipt");
  detachThermalPageStyle();
}

function printWhenReceiptReady(): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.print();
    });
  });
}

export function receiptFromInvoiceDetail(invoice: InvoiceDetail): SalesInvoiceReceipt {
  return {
    invoiceNumber: invoice.number,
    invoiceDate: invoice.date,
    customerName: invoice.personName ?? "—",
    subtotal: invoice.subtotal,
    paidAmount: invoice.receivedAmount,
    remainingBalance: invoice.outstandingAmount,
    lines: invoice.lines.map((line) => ({
      productName: line.productName ?? "—",
      qtyKg: line.qtyKg,
      ratePerKg: line.ratePerKg,
      lineTotal: line.amount ?? line.qtyKg * line.ratePerKg,
    })),
  };
}

/**
 * Single print path: mount one receipt on `body`, hide the app shell, print, unmount.
 * Does not create or modify invoices.
 */
export function printInvoiceReceipt(receipt: SalesInvoiceReceipt): void {
  const existing = document.getElementById("thermal-receipt-print-mount");
  existing?.remove();

  const mount = document.createElement("div");
  mount.id = "thermal-receipt-print-mount";
  mount.className = "thermal-receipt-print-mount";
  document.body.appendChild(mount);

  const root: Root = createRoot(mount);
  root.render(<SalesThermalReceipt receipt={receipt} forPrint />);

  beginThermalPrint();

  const cleanup = () => {
    endThermalPrint();
    root.unmount();
    mount.remove();
  };

  window.addEventListener("afterprint", cleanup, { once: true });

  printWhenReceiptReady();
}

/** @deprecated Use printInvoiceReceipt — kept as alias for detail actions. */
export function printSalesThermalReceiptFromPage(receipt: SalesInvoiceReceipt): void {
  printInvoiceReceipt(receipt);
}