import type { Metadata } from "next";
import { SupplierPlasticReportPanel } from "@/components/reports/reportPanels";

export const metadata: Metadata = { title: "Supplier-wise Plastic Reports" };

export default function Page() {
  return <SupplierPlasticReportPanel />;
}
