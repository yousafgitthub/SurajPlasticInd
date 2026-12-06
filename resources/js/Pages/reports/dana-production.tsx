import { DanaProductionMysqlReportPanel } from "@/components/reports/MysqlProductionReportPanels";
import type { DanaMysqlBatch } from "@/reports/mysqlProduction";

export default function Page({
  report,
}: {
  report: { batches: DanaMysqlBatch[]; formula: string };
}) {
  return <DanaProductionMysqlReportPanel report={report} />;
}
