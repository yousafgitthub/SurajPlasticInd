import type { Metadata } from "next";
import { FinishedStockPage } from "@/components/bags/FinishedStockPage";

export const metadata: Metadata = { title: "Finished Goods Stock" };

export default function Page() {
  return <FinishedStockPage />;
}
