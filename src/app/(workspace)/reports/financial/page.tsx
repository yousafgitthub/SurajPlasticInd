import type { Metadata } from "next";
import { FinancialReportsPage } from "@/components/reports/CategoryReportPages";

export const metadata: Metadata = { title: "Financial Reports" };

export default function Page() {
  return <FinancialReportsPage />;
}
