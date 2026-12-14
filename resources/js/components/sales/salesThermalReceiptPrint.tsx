import { createRoot, type Root } from "react-dom/client";
import type { InvoiceDetail, SalesInvoiceReceipt } from "./salesMysqlTypes";
import { SalesThermalReceipt } from "./SalesThermalReceipt";
import type { ReceiptLocale } from "./receiptLocale";
import { brandLogoSrc, DEFAULT_COMPANY, type CompanyProfile } from "@/lib/brand";

const THERMAL_PRINT_STYLE_ID = "thermal-print-page-style";
const THERMAL_PRINT_MOUNT_ID = "thermal-receipt-print-mount";

export type ReceiptPrintOptions = {
  locale?: ReceiptLocale;
  company?: CompanyProfile;
};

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

function decodeImage(img: HTMLImageElement): Promise<void> {
  if (typeof img.decode === "function") {
    return img.decode().then(() => undefined).catch(() => undefined);
  }

  return Promise.resolve();
}

function waitForPrintAssets(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"));
  if (images.length === 0) {
    return Promise.resolve();
  }

  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          const finish = () => {
            void decodeImage(img).finally(() => resolve());
          };
          if (img.complete && img.naturalWidth > 0) {
            finish();
            return;
          }
          img.addEventListener("load", finish, { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
          window.setTimeout(() => resolve(), 2500);
        }),
    ),
  ).then(() => undefined);
}

function preloadBrandLogo(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve();
    };
    const img = new Image();
    img.addEventListener("load", () => {
      void decodeImage(img).finally(finish);
    }, { once: true });
    img.addEventListener("error", finish, { once: true });
    img.src = brandLogoSrc();
    if (img.complete && img.naturalWidth > 0) {
      void decodeImage(img).finally(finish);
    }
    window.setTimeout(finish, 2500);
  });
}

function waitForFonts(): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts?.ready) {
    return Promise.resolve();
  }

  return Promise.race([
    fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
  ]);
}

function printWhenReceiptReady(mount: HTMLElement): void {
  void Promise.all([preloadBrandLogo(), waitForPrintAssets(mount), waitForFonts()]).then(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  });
}

export function receiptFromInvoiceDetail(invoice: InvoiceDetail): SalesInvoiceReceipt {
  return {
    invoiceNumber: invoice.number,
    invoiceDate: invoice.date,
    customerName: invoice.personName ?? "—",
    subtotal: invoice.subtotal,
    discount: invoice.discount,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.receivedAmount,
    remainingBalance: invoice.outstandingAmount,
    lines: invoice.lines.map((line) => ({
      lineType: line.lineType ?? "bag",
      productTypeLabel: line.productTypeLabel ?? (line.lineType === "dana" ? "Dana" : "Finished Bags"),
      productName: line.productName ?? "—",
      color: line.color,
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
export function printInvoiceReceipt(receipt: SalesInvoiceReceipt, options: ReceiptPrintOptions = {}): void {
  document.getElementById(THERMAL_PRINT_MOUNT_ID)?.remove();

  const mount = document.createElement("div");
  mount.id = THERMAL_PRINT_MOUNT_ID;
  mount.className = "thermal-receipt-print-mount";
  document.body.insertBefore(mount, document.body.firstChild);

  const root: Root = createRoot(mount);
  root.render(
    <SalesThermalReceipt
      receipt={receipt}
      company={options.company ?? DEFAULT_COMPANY}
      locale={options.locale ?? options.company?.receiptLanguage ?? "en"}
      forPrint
    />,
  );

  beginThermalPrint();

  const cleanup = () => {
    endThermalPrint();
    root.unmount();
    mount.remove();
  };

  window.addEventListener("afterprint", cleanup, { once: true });

  printWhenReceiptReady(mount);
}

/** @deprecated Use printInvoiceReceipt — kept as alias for detail actions. */
export function printSalesThermalReceiptFromPage(receipt: SalesInvoiceReceipt, options?: ReceiptPrintOptions): void {
  printInvoiceReceipt(receipt, options);
}
