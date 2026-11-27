import type { Metadata } from "next";
import { DanaProductionReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Dana Production Reports" };

export default function Page() {
  return <DanaProductionReportPanel />;
}
