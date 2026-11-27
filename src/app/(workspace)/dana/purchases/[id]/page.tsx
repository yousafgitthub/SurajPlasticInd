import type { Metadata } from "next";
import { PurchaseDetailPage } from "@/components/dana/PurchaseDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Dana Purchase" };

export default function Page({ params }: PageProps) {
  return <PurchaseDetailPage purchaseId={params.id} />;
}
