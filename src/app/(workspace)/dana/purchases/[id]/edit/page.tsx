import type { Metadata } from "next";
import { PurchaseFormPage } from "@/components/dana/PurchaseFormPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Dana Purchase" };

export default function Page({ params }: PageProps) {
  return <PurchaseFormPage purchaseId={params.id} />;
}
