import { WasteMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlWasteRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { rows: MysqlWasteRow[]; note: string } }) {
  return <WasteMysqlReportPanel report={report} />;
}
