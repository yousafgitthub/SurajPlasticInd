import type { Metadata } from "next";
import { BagProductionReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Bag Production Reports" };

export default function Page() {
  return <BagProductionReportPanel />;
}
