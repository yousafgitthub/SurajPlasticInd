import { FinishedStockMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlFinishedRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { rows: MysqlFinishedRow[] } }) {
  return <FinishedStockMysqlReportPanel report={report} />;
}
