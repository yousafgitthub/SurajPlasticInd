import { DanaStockMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlDanaTypeRow, MysqlMovement } from "@/reports/mysqlFactory";

export default function Page({
  report,
}: {
  report: { typeRows: MysqlDanaTypeRow[]; movements: MysqlMovement[]; bagConsumptionKg: number };
}) {
  return <DanaStockMysqlReportPanel report={report} />;
}
