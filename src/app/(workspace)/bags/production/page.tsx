import type { Metadata } from "next";
import { BagProductionListPage } from "@/components/bags/BagProductionListPage";

export const metadata: Metadata = { title: "Bag Production" };

export default function Page() {
  return <BagProductionListPage />;
}
