import { DanaPurchaseMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlPurchaseRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { purchases: MysqlPurchaseRow[] } }) {
  return <DanaPurchaseMysqlReportPanel report={report} />;
}
