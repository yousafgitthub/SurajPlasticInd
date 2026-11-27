import type { Metadata } from "next";
import { BagProductionFormPage } from "@/components/bags/BagProductionFormPage";

export const metadata: Metadata = { title: "New Bag Production" };

export default function Page() {
  return <BagProductionFormPage />;
}
