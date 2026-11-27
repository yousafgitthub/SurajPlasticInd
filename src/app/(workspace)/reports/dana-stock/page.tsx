import type { Metadata } from "next";
import { DanaStockReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Dana Stock Reports" };

export default function Page() {
  return <DanaStockReportPanel />;
}
