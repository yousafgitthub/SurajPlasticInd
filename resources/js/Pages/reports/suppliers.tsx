import { SupplierMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlReceipt } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { receipts: MysqlReceipt[] } }) {
  return <SupplierMysqlReportPanel report={report} />;
}
