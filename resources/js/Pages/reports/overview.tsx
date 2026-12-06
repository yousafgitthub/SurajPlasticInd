import { FinancialMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type {
  MysqlExpenseRow,
  MysqlInvoiceRow,
  MysqlKhataPerson,
  MysqlPayrollRow,
  MysqlPurchaseRow,
  MysqlReceipt,
} from "@/reports/mysqlFactory";

export default function Page({
  report,
}: {
  report: {
    receipts: MysqlReceipt[];
    purchases: MysqlPurchaseRow[];
    invoices: MysqlInvoiceRow[];
    expenses: MysqlExpenseRow[];
    payrolls: MysqlPayrollRow[];
    payments: { id: number; date: string; amount: number }[];
    people: MysqlKhataPerson[];
    note: string;
  };
}) {
  return <FinancialMysqlReportPanel report={report} />;
}
