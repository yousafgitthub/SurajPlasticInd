import { SalesMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlInvoiceRow } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { invoices: MysqlInvoiceRow[] } }) {
  return <SalesMysqlReportPanel report={report} />;
}
