import type { SalesInvoiceReceipt } from "./salesMysqlTypes";
import { RECEIPT_LABELS, receiptProductTypeLabel, type ReceiptLocale } from "./receiptLocale";
import {
  brandLogoSrc,
  BRAND_LOGO_HEIGHT,
  BRAND_LOGO_WIDTH,
  BRAND_NAME,
  normalizeCompany,
  type CompanyProfile,
} from "@/lib/brand";
import { formatDisplayDate, formatKg, formatPkr, formatReceiptRate } from "@/lib/format";

export function SalesThermalReceipt({
  receipt,
  company,
  locale = "en",
  forPrint = false,
}: {
  receipt: SalesInvoiceReceipt;
  company?: Partial<CompanyProfile> | null;
  locale?: ReceiptLocale;
  /** When true, receipt is the only visible node during print (mounted by printInvoiceReceipt). */
  forPrint?: boolean;
}) {
  const labels = RECEIPT_LABELS[locale];
  const profile = normalizeCompany(company);
  const isUrdu = locale === "ur";
  const labelDir = isUrdu ? "rtl" : undefined;

  return (
    <div
      className={`thermal-receipt${forPrint ? " thermal-receipt--print-root" : ""}${isUrdu ? " thermal-receipt--ur" : ""}`}
      lang={isUrdu ? "ur" : "en"}
      dir="ltr"
      data-testid="sales-thermal-receipt"
    >
      <header className="thermal-receipt__header">
        <img
          className="thermal-receipt__logo"
          src={brandLogoSrc()}
          alt={profile.name || BRAND_NAME}
          width={BRAND_LOGO_WIDTH}
          height={BRAND_LOGO_HEIGHT}
          decoding="sync"
          fetchPriority="high"
        />
        <p className="thermal-receipt__company" dir="auto">
          {profile.name}
        </p>
        {profile.address ? (
          <p className="thermal-receipt__contact" dir="auto">
            {profile.address}
          </p>
        ) : null}
        {profile.phone ? (
          <p className="thermal-receipt__contact thermal-receipt__num" dir="ltr">
            {profile.phone}
          </p>
        ) : null}
        <p className="thermal-receipt__meta">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.invoice}</span>{" "}
          <span className="thermal-receipt__num">{receipt.invoiceNumber}</span>
        </p>
        <p className="thermal-receipt__meta">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.date}</span>{" "}
          <span className="thermal-receipt__num">{formatDisplayDate(receipt.invoiceDate)}</span>
        </p>
      </header>

      <table className="thermal-receipt__table">
        <colgroup>
          <col className="thermal-receipt__col-item" />
          <col className="thermal-receipt__col-rate" />
          <col className="thermal-receipt__col-kg" />
        </colgroup>
        <thead>
          <tr>
            <th className="thermal-receipt__col-item">
              <span className="thermal-receipt__label" dir={labelDir}>{labels.item}</span>
            </th>
            <th className="thermal-receipt__col-rate">
              <span className="thermal-receipt__label" dir={labelDir}>{labels.rate}</span>
            </th>
            <th className="thermal-receipt__col-kg">
              <span className="thermal-receipt__label" dir={labelDir}>{labels.kg}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {receipt.lines.map((line, index) => (
            <tr key={`${line.productName}-${index}`}>
              <td className="thermal-receipt__col-item">
                {receiptProductTypeLabel(line.productTypeLabel, line.lineType, locale) ? `${receiptProductTypeLabel(line.productTypeLabel, line.lineType, locale)}: ` : ""}
                {line.productName}
              </td>
              <td className="thermal-receipt__col-rate">
                <span className="thermal-receipt__num">{formatReceiptRate(line.ratePerKg)}</span>
              </td>
              <td className="thermal-receipt__col-kg">
                <span className="thermal-receipt__num">{formatKg(line.qtyKg)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="thermal-receipt__summary">
        <div className="thermal-receipt__summary-row">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.total}</span>
          <span className="thermal-receipt__num">{formatPkr(receipt.totalAmount)}</span>
        </div>
        <div className="thermal-receipt__summary-row">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.discount}</span>
          <span className="thermal-receipt__num">{formatPkr(receipt.discount)}</span>
        </div>
        <div className="thermal-receipt__summary-row">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.paid}</span>
          <span className="thermal-receipt__num">{formatPkr(receipt.paidAmount)}</span>
        </div>
        <div className="thermal-receipt__summary-row thermal-receipt__summary-row--bold">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.remaining}</span>
          <span className="thermal-receipt__num">{formatPkr(receipt.remainingBalance)}</span>
        </div>
      </div>

      <footer className="thermal-receipt__sign">
        <div className="thermal-receipt__sign-space" aria-hidden />
        <div className="thermal-receipt__sign-line" />
        <p className="thermal-receipt__sign-caption">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.signature}</span>
        </p>
        <p className="thermal-receipt__thanks">
          <span className="thermal-receipt__label" dir={labelDir}>{labels.thanks}</span>
        </p>
      </footer>
    </div>
  );
}
