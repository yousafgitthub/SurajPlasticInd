import type { Metadata } from "next";
import { FinishedStockReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Finished Stock Reports" };

export default function Page() {
  return <FinishedStockReportPanel />;
}
