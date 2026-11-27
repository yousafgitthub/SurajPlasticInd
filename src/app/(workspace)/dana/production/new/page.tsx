import type { Metadata } from "next";
import { ProductionFormPage } from "@/components/dana/ProductionFormPage";

export const metadata: Metadata = { title: "New Dana Production" };

export default function Page() {
  return <ProductionFormPage />;
}
