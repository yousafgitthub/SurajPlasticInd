import type { Metadata } from "next";
import { BagProductionDetailPage } from "@/components/bags/BagProductionDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Bag Production Batch" };

export default function Page({ params }: PageProps) {
  return <BagProductionDetailPage batchId={params.id} />;
}
