import type { SalesInvoiceReceipt } from "./salesMysqlTypes";
import { formatKg, formatPkr } from "@/lib/format";

const RECEIPT_BUSINESS_NAME = "New Suraj Plastic Industry";

export function SalesThermalReceipt({
  receipt,
  forPrint = false,
}: {
  receipt: SalesInvoiceReceipt;
  /** When true, receipt is the only visible node during print (mounted by printInvoiceReceipt). */
  forPrint?: boolean;
}) {
  return (
    <div
      className={`thermal-receipt${forPrint ? " thermal-receipt--print-root" : ""}`}
      aria-hidden={!forPrint}
      data-testid="sales-thermal-receipt"
    >
      <div className="thermal-receipt__header">
        <p className="thermal-receipt__title">{RECEIPT_BUSINESS_NAME}</p>
        <p className="thermal-receipt__meta">
          <span>Invoice: {receipt.invoiceNumber}</span>
        </p>
        <p className="thermal-receipt__meta">
          <span>Date: {receipt.invoiceDate}</span>
        </p>
        <p className="thermal-receipt__meta">
          <span>Customer: {receipt.customerName}</span>
        </p>
      </div>

      <div className="thermal-receipt__rule" />

      <table className="thermal-receipt__table">
        <thead>
          <tr>
            <th className="thermal-receipt__col-type">Product Type</th>
            <th className="thermal-receipt__col-qty">Qty (KG)</th>
            <th className="thermal-receipt__col-rate">Rate/KG</th>
            <th className="thermal-receipt__col-total">Total</th>
          </tr>
        </thead>
        <tbody>
          {receipt.lines.map((line, index) => (
            <tr key={`${line.productName}-${index}`}>
              <td className="thermal-receipt__col-type">{line.productName}</td>
              <td className="thermal-receipt__col-qty">{formatKg(line.qtyKg)}</td>
              <td className="thermal-receipt__col-rate">{formatPkr(line.ratePerKg)}</td>
              <td className="thermal-receipt__col-total">{formatPkr(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="thermal-receipt__rule" />

      <div className="thermal-receipt__summary">
        <div className="thermal-receipt__summary-row">
          <span>Subtotal</span>
          <span>{formatPkr(receipt.subtotal)}</span>
        </div>
        <div className="thermal-receipt__summary-row">
          <span>Paid Amount</span>
          <span>{formatPkr(receipt.paidAmount)}</span>
        </div>
        <div className="thermal-receipt__summary-row thermal-receipt__summary-row--bold">
          <span>Remaining Balance</span>
          <span>{formatPkr(receipt.remainingBalance)}</span>
        </div>
      </div>

      <div className="thermal-receipt__rule" />

      <p className="thermal-receipt__footer">Thank you for your business!</p>
    </div>
  );
}