import { ExpenseMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlExpenseRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { expenses: MysqlExpenseRow[] } }) {
  return <ExpenseMysqlReportPanel report={report} />;
}
