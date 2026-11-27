import type { Metadata } from "next";
import { ProductionDetailPage } from "@/components/dana/ProductionDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Dana Production Batch" };

export default function Page({ params }: PageProps) {
  return <ProductionDetailPage batchId={params.id} />;
}
