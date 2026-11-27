import type { Metadata } from "next";
import { InventoryPage } from "@/components/dana/InventoryPage";

export const metadata: Metadata = { title: "Dana Inventory" };

export default function Page() {
  return <InventoryPage />;
}
