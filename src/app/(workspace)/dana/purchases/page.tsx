import type { Metadata } from "next";
import { PurchaseListPage } from "@/components/dana/PurchaseListPage";

export const metadata: Metadata = { title: "Dana Purchases" };

export default function Page() {
  return <PurchaseListPage />;
}
