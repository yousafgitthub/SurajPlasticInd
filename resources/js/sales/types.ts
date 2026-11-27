import type { DocStatus } from "@/rawPlastic/types";

export type OrderLine = {
  id: string;
  productId: string;
  qtyKg: number;
  ratePerKg: number;
  amount: number;
};

export type FulfilmentStatus = "open" | "partial" | "fulfilled" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export type CustomerOrder = {
  id: string;
  number: string;
  date: string;
  personId: string;
  notes: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalKg: number;
  fulfilmentStatus: FulfilmentStatus;
  paymentStatus: PaymentStatus;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type InvoiceLine = {
  id: string;
  productId: string;
  qtyKg: number;
  ratePerKg: number;
  amount: number;
};

export type SalesInvoice = {
  id: string;
  number: string;
  date: string;
  personId: string;
  orderId?: string;
  notes: string;
  lines: InvoiceLine[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalKg: number;
  receivedAmount: number;
  outstandingAmount: number;
  paymentStatus: PaymentStatus;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type PaymentMethod = "cash" | "bank" | "jazzcash" | "easypaisa" | "other";

export type PaymentDirection = "in" | "out";

export type PaymentAllocation = {
  id: string;
  targetType: "sales_invoice" | "plastic_receipt" | "dana_purchase";
  targetId: string;
  amount: number;
};

/** Standalone payment/receipt document — creates exactly one Khata row when posted. */
export type PaymentDocument = {
  id: string;
  number: string;
  date: string;
  personId: string;
  direction: PaymentDirection;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
  allocations: PaymentAllocation[];
  unallocatedAmount: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type SalesSlice = {
  customerOrders: CustomerOrder[];
  salesInvoices: SalesInvoice[];
  paymentDocuments: PaymentDocument[];
};
