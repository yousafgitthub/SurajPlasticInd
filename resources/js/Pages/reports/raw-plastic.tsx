import { RawPlasticMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlReceipt, MysqlSorting } from "@/reports/mysqlFactory";

export default function Page({
  report,
}: {
  report: { receipts: MysqlReceipt[]; sortings: MysqlSorting[]; sortedStockKg: number; unsortedStockKg: number };
}) {
  return <RawPlasticMysqlReportPanel report={report} />;
}
