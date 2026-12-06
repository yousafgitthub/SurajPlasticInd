import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

export type SalesPersonOption = { id: number; name: string; phone?: string };
export type SalesProductOption = { id: number; name: string };

export type SalesInvoiceReceiptLine = {
  productName: string;
  qtyKg: number;
  ratePerKg: number;
  lineTotal: number;
};

export type SalesInvoiceReceipt = {
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  lines: SalesInvoiceReceiptLine[];
};

export type InvoiceRow = {
  id: number;
  number: string;
  invoice_date: string;
  total_kg: number;
  total_amount: number;
  received_amount: number;
  outstanding_amount: number;
  payment_status: string;
  payment_label?: string;
  status: string;
  person?: { id: number; name: string } | null;
  receipt: SalesInvoiceReceipt;
};

export type InvoiceLine = {
  id?: number;
  orderLineId?: number | null;
  productId: number;
  productName?: string;
  qtyKg: number;
  invoicedKg?: number;
  remainingKg?: number;
  ratePerKg: number;
  amount?: number;
};

export type InvoiceDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  personName?: string;
  orderId?: number | null;
  orderNumber?: string;
  notes: string | null;
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalKg: number;
  receivedAmount: number;
  outstandingAmount: number;
  paymentStatus: string;
  paymentLabel?: string;
  status: string;
  lines: InvoiceLine[];
};

export type OrderFromInvoice = {
  id: number;
  number: string;
  date: string;
  personId: number;
  notes: string | null;
  discount: number;
  lines: {
    orderLineId: number;
    productId: number;
    productName?: string;
    orderedKg: number;
    invoicedKg: number;
    remainingKg: number;
    qtyKg: number;
    ratePerKg: number;
  }[];
};

export type OrderInvoiceHistoryRow = {
  id: number;
  number: string;
  date: string;
  qtyKg: number;
  amount: number;
  paymentStatus: string;
  paymentLabel: string;
  status: string;
};

export type OrderRow = {
  id: number;
  number: string;
  order_date: string;
  total_kg: number;
  invoiced_kg?: number;
  remaining_kg?: number;
  total_amount: number;
  fulfilment_status: string;
  fulfilment_label?: string;
  payment_status: string;
  status: string;
  person?: { id: number; name: string } | null;
};

export type OrderDetail = {
  id: number;
  number: string;
  date: string;
  expectedDeliveryDate?: string | null;
  personId: number;
  personName?: string;
  notes: string | null;
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalKg: number;
  invoicedKg?: number;
  remainingKg?: number;
  fulfilmentStatus: string;
  fulfilmentLabel?: string;
  paymentStatus: string;
  status: string;
  canInvoice?: boolean;
  invoices?: OrderInvoiceHistoryRow[];
  lines: InvoiceLine[];
};

export type PaymentRow = {
  id: number;
  number: string;
  payment_date: string;
  direction: string;
  amount: number;
  method: string;
  unallocated_amount: number;
  status: string;
  person?: { id: number; name: string } | null;
};

export type PaymentDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  personName?: string;
  direction: string;
  amount: number;
  method: string;
  reference: string;
  notes: string | null;
  unallocatedAmount: number;
  status: string;
  allocations: { id: number; targetType: string; targetId: string; amount: number }[];
};

export type OpenTarget = {
  id: number;
  targetType: string;
  label: string;
  outstanding: number;
};

export type InvoicePaginator = LaravelPaginator<InvoiceRow>;
export type OrderPaginator = LaravelPaginator<OrderRow>;
export type PaymentPaginator = LaravelPaginator<PaymentRow>;
