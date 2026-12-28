export type ReceiptLocale = "en" | "ur";

export type ReceiptLabels = {
  invoice: string;
  date: string;
  item: string;
  rate: string;
  kg: string;
  total: string;
  discount: string;
  paid: string;
  remaining: string;
  signature: string;
  thanks: string;
  dana: string;
  finishedBags: string;
};

export const RECEIPT_LABELS: Record<ReceiptLocale, ReceiptLabels> = {
  en: {
    invoice: "Invoice",
    date: "Date",
    item: "Item",
    rate: "Rate",
    kg: "KG's",
    total: "Total",
    discount: "Discount",
    paid: "Paid",
    remaining: "Still to receive",
    signature: "Signature",
    thanks: "Thank you for shopping with Us please come again",
    dana: "Dana",
    finishedBags: "Finished Bags",
  },
  ur: {
    invoice: "انوائس",
    date: "تاریخ",
    item: "آئٹم",
    rate: "ریٹ",
    kg: "کلوگرام",
    total: "کل رقم",
    discount: "رعایت",
    paid: "وصول شدہ",
    remaining: "باقی رقم",
    signature: "دستخط",
    thanks: "خریداری کا شکریہ، دوبارہ تشریف لائیں",
    dana: "دانہ",
    finishedBags: "تیار بیگز",
  },
};

export function receiptProductTypeLabel(label: string | undefined, lineType: string | undefined, locale: ReceiptLocale): string {
  const labels = RECEIPT_LABELS[locale];
  if (lineType === "dana" || label === "Dana") return labels.dana;
  if (lineType === "bag" || label === "Finished Bags" || label === "Finished bags") return labels.finishedBags;
  return label ?? "";
}
