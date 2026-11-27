import type { Metadata } from "next";
import { FinancialReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Financial Overview" };

export default function Page() {
  return <FinancialReportPanel />;
}
