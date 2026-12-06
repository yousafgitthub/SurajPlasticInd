import { StockMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlDanaTypeRow, MysqlFinishedRow, MysqlMovement } from "@/reports/mysqlFactory";

export default function Page({
  report,
}: {
  report: {
    dana: { typeRows: MysqlDanaTypeRow[]; movements: MysqlMovement[]; bagConsumptionKg: number };
    finished: { rows: MysqlFinishedRow[] };
  };
}) {
  return <StockMysqlReportPanel report={report} />;
}
