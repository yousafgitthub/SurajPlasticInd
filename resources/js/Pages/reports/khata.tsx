import { KhataMysqlReportPanel } from "@/components/reports/MysqlFactoryReportPanels";
import type { MysqlKhataPerson } from "@/reports/mysqlFactory";

export default function Page({ report }: { report: { people: MysqlKhataPerson[] } }) {
  return <KhataMysqlReportPanel report={report} />;
}
