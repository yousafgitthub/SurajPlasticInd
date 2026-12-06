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
    remaining: "Remaining",
    signature: "Signature",
    thanks: "Thank you for shopping with Us please come again",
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
    remaining: "بقایا",
    signature: "دستخط",
    thanks: "خریداری کا شکریہ، دوبارہ تشریف لائیں",
  },
};
