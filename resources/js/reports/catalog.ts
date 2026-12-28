import { t, type LabelKey } from "@/lib/labels";

export type ReportCard = {
  id: string;
  title: string;
  description: string;
  href: string;
  group: "stock" | "production" | "financial";
  titleKey: LabelKey;
  descriptionKey: LabelKey;
  /** When true, data is partial because Phase 6 waste stock was not built. */
  limited?: boolean;
};

export function reportCardTitle(card: ReportCard): string {
  return t(card.titleKey);
}

export function reportCardDescription(card: ReportCard): string {
  return t(card.descriptionKey);
}

export const REPORT_CARDS: ReportCard[] = [
  {
    id: "raw-plastic",
    title: "Raw Plastic Reports",
    titleKey: "reportRawPlastic",
    description: "Receipts by date, material/color breakdown, sorted vs unsorted stock, sorting yield.",
    descriptionKey: "reportRawPlasticHelp",
    href: "/reports/raw-plastic",
    group: "stock",
  },
  {
    id: "suppliers",
    title: "Supplier-wise Plastic Reports",
    titleKey: "reportSuppliers",
    description: "Received KG and amount by supplier/person from posted plastic receipts.",
    descriptionKey: "reportSuppliersHelp",
    href: "/reports/suppliers",
    group: "stock",
  },
  {
    id: "dana-purchase",
    title: "Dana Purchase Report",
    titleKey: "reportDanaPurchase",
    description: "Confirmed Dana purchases with KG, amount, paid and still-to-pay balances.",
    descriptionKey: "reportDanaPurchaseHelp",
    href: "/reports/dana-purchase",
    group: "stock",
  },
  {
    id: "stock-report",
    title: "Stock Report",
    titleKey: "reportStock",
    description: "Combined Dana and finished bag availability by product/type.",
    descriptionKey: "reportStockHelp",
    href: "/reports/stock-report",
    group: "stock",
  },
  {
    id: "sales",
    title: "Sales Report",
    titleKey: "reportSales",
    description: "Confirmed sales invoices with KG, totals, receipts and still-to-receive balances.",
    descriptionKey: "reportSalesHelp",
    href: "/reports/sales",
    group: "financial",
  },
  {
    id: "profit-loss",
    title: "Profit & Loss Report",
    titleKey: "reportProfitLoss",
    description: "Monthly sales, material consumed in production, payroll, expenses, gross and net profit.",
    descriptionKey: "reportProfitLossHelp",
    href: "/reports/profit-loss",
    group: "financial",
  },
  {
    id: "dana-production",
    title: "Dana Production Reports",
    titleKey: "reportDanaProduction",
    description: "Confirmed Dana batches: input, good output, scrap, and difference in KG.",
    descriptionKey: "reportDanaProductionHelp",
    href: "/reports/dana-production",
    group: "production",
  },
  {
    id: "dana-stock",
    title: "Dana Stock Reports",
    titleKey: "reportDanaStock",
    description: "Available Dana by type/color, manufactured vs purchased, movements, bag consumption.",
    descriptionKey: "reportDanaStockHelp",
    href: "/reports/dana-stock",
    group: "stock",
  },
  {
    id: "waste",
    title: "Production Scrap Report",
    titleKey: "reportWaste",
    description: "Production scrap from confirmed Dana and bag batches. Waste stock is not included in this report.",
    descriptionKey: "reportWasteHelp",
    href: "/reports/waste",
    group: "stock",
    limited: true,
  },
  {
    id: "bag-production",
    title: "Bag Production Reports",
    titleKey: "reportBagProduction",
    description: "Confirmed bag batches: Dana used, finished KG, waste, and difference in KG.",
    descriptionKey: "reportBagProductionHelp",
    href: "/reports/bag-production",
    group: "production",
  },
  {
    id: "finished-stock",
    title: "Finished Stock Reports",
    titleKey: "reportFinishedStock",
    description: "Product-wise available KG, production in, sales out, adjustments, closing balance.",
    descriptionKey: "reportFinishedStockHelp",
    href: "/reports/finished-stock",
    group: "stock",
  },
  {
    id: "khata",
    title: "Customer/Supplier Khata Reports",
    titleKey: "reportKhata",
    description: "Person-wise payable, receivable, payments, receipts, and net balance.",
    descriptionKey: "reportKhataHelp",
    href: "/reports/khata",
    group: "financial",
  },
  {
    id: "payroll",
    title: "Payroll Reports",
    titleKey: "reportPayroll",
    description: "Theka earnings, payroll documents, advances, paid and outstanding wages.",
    descriptionKey: "reportPayrollHelp",
    href: "/reports/payroll",
    group: "financial",
  },
  {
    id: "expenses",
    title: "Hall-wise Expense Reports",
    titleKey: "reportExpenses",
    description: "Expenses by category, hall (A/B/C/General), payment method and period.",
    descriptionKey: "reportExpensesHelp",
    href: "/reports/expenses",
    group: "financial",
  },
  {
    id: "financial",
    title: "Financial Overview",
    titleKey: "reportFinancial",
    description: "Payables, receivables, purchases, sales, expenses and payroll totals. Not labeled as profit.",
    descriptionKey: "reportFinancialHelp",
    href: "/reports/overview",
    group: "financial",
  },
];
