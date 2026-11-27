import type { Metadata } from "next";
import { WasteReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Waste Reports" };

export default function Page() {
  return <WasteReportPanel />;
}
