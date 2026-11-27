import type { Metadata } from "next";
import { StockReportsPage } from "@/components/reports/CategoryReportPages";

export const metadata: Metadata = { title: "Stock Reports" };

export default function Page() {
  return <StockReportsPage />;
}
