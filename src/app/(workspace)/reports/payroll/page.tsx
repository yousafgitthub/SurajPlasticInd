import type { Metadata } from "next";
import { PayrollReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Payroll Reports" };

export default function Page() {
  return <PayrollReportPanel />;
}
