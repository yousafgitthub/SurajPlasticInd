import type { Metadata } from "next";
import { KhataReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Khata Reports" };

export default function Page() {
  return <KhataReportPanel />;
}
