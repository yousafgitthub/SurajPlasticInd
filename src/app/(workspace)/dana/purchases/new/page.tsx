import type { Metadata } from "next";
import { PurchaseFormPage } from "@/components/dana/PurchaseFormPage";

export const metadata: Metadata = { title: "New Dana Purchase" };

export default function Page() {
  return <PurchaseFormPage />;
}
