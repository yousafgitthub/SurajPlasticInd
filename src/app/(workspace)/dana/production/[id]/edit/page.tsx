import type { Metadata } from "next";
import { ProductionFormPage } from "@/components/dana/ProductionFormPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Dana Production" };

export default function Page({ params }: PageProps) {
  return <ProductionFormPage batchId={params.id} />;
}
