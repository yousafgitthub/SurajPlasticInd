import type { Metadata } from "next";
import { PurchasesHubPage } from "@/components/sales/PurchasesHubPage";

export const metadata: Metadata = { title: "Purchases" };

export default function Page() {
  return <PurchasesHubPage />;
}
