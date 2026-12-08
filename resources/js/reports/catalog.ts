export type ReportCard = {
  id: string;
  title: string;
  description: string;
  href: string;
  group: "stock" | "production" | "financial";
  /** When true, data is partial because Phase 6 waste stock was not built. */
  limited?: boolean;
};

export const REPORT_CARDS: ReportCard[] = [
  {
    id: "raw-plastic",
    title: "Raw Plastic Reports",
    description: "Receipts by date, material/color breakdown, sorted vs unsorted stock, sorting yield.",
    href: "/reports/raw-plastic",
    group: "stock",
  },
  {
    id: "suppliers",
    title: "Supplier-wise Plastic Reports",
    description: "Received KG and amount by supplier/person from posted plastic receipts.",
    href: "/reports/suppliers",
    group: "stock",
  },
  {
    id: "dana-purchase",
    title: "Dana Purchase Report",
    description: "Posted Dana purchases with KG, amount, paid and outstanding balances.",
    href: "/reports/dana-purchase",
    group: "stock",
  },
  {
    id: "stock-report",
    title: "Stock Report",
    description: "Combined Dana and finished bag availability by product/type.",
    href: "/reports/stock-report",
    group: "stock",
  },
  {
    id: "sales",
    title: "Sales Report",
    description: "Posted sales invoices with KG, totals, receipts and outstanding balances.",
    href: "/reports/sales",
    group: "financial",
  },
  {
    id: "profit-loss",
    title: "Profit & Loss Report",
    description: "Monthly sales, material consumed in production, payroll, expenses, gross and net profit.",
    href: "/reports/profit-loss",
    group: "financial",
  },
  {
    id: "dana-production",
    title: "Dana Production Reports",
    description: "Posted MySQL Dana batches: input, good output, scrap, and unaccounted KG.",
    href: "/reports/dana-production",
    group: "production",
  },
  {
    id: "dana-stock",
    title: "Dana Stock Reports",
    description: "Available Dana by type/color, manufactured vs purchased, movements, bag consumption.",
    href: "/reports/dana-stock",
    group: "stock",
  },
  {
    id: "waste",
    title: "Production Scrap Report",
    description: "Production scrap from posted Dana and bag batches. This is a scrap report, not a waste stock ledger.",
    href: "/reports/waste",
    group: "stock",
    limited: true,
  },
  {
    id: "bag-production",
    title: "Bag Production Reports",
    description: "Posted MySQL bag batches: Dana used, finished KG, waste, and unaccounted KG.",
    href: "/reports/bag-production",
    group: "production",
  },
  {
    id: "finished-stock",
    title: "Finished Stock Reports",
    description: "Product-wise available KG, production in, sales out, adjustments, closing balance.",
    href: "/reports/finished-stock",
    group: "stock",
  },
  {
    id: "khata",
    title: "Customer/Supplier Khata Reports",
    description: "Person-wise payable, receivable, payments, receipts, and net balance.",
    href: "/reports/khata",
    group: "financial",
  },
  {
    id: "payroll",
    title: "Payroll Reports",
    description: "Theka earnings, payroll documents, advances, paid and outstanding wages.",
    href: "/reports/payroll",
    group: "financial",
  },
  {
    id: "expenses",
    title: "Hall-wise Expense Reports",
    description: "Expenses by category, hall (A/B/C/General), payment method and period.",
    href: "/reports/expenses",
    group: "financial",
  },
  {
    id: "financial",
    title: "Financial Overview",
    description: "Payables, receivables, purchases, sales, expenses and payroll totals. Not labeled as profit.",
    href: "/reports/overview",
    group: "financial",
  },
];
