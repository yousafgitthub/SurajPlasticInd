import type { Metadata } from "next";
import { ExpenseReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Expense Reports" };

export default function Page() {
  return <ExpenseReportPanel />;
}
