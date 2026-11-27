import type { Metadata } from "next";
import { ProductionListPage } from "@/components/dana/ProductionListPage";

export const metadata: Metadata = { title: "Dana Production" };

export default function Page() {
  return <ProductionListPage />;
}
