import { PayrollMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlPayrollRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { payrolls: MysqlPayrollRow[] } }) {
  return <PayrollMysqlReportPanel report={report} />;
}
