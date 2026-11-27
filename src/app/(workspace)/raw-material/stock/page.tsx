import type { Metadata } from "next";
import { StockPage } from "@/components/rawPlastic/StockPage";

export const metadata: Metadata = { title: "Raw Plastic Stock" };

export default function Page() {
  return <StockPage />;
}
