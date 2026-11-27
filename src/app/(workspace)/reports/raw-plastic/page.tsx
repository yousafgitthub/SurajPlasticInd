import type { Metadata } from "next";
import { RawPlasticReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Raw Plastic Reports" };

export default function Page() {
  return <RawPlasticReportPanel />;
}
