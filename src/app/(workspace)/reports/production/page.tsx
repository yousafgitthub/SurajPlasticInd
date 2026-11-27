import type { Metadata } from "next";
import { ProductionReportsPage } from "@/components/reports/CategoryReportPages";

export const metadata: Metadata = { title: "Production Reports" };

export default function Page() {
  return <ProductionReportsPage />;
}
