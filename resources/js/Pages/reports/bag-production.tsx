import { BagProductionMysqlReportPanel } from "@/components/reports/MysqlProductionReportPanels";
import type { BagMysqlBatch } from "@/reports/mysqlProduction";

export default function Page({
  report,
}: {
  report: { batches: BagMysqlBatch[]; formula: string };
}) {
  return <BagProductionMysqlReportPanel report={report} />;
}
