import type { Metadata } from "next";
import { BagProductionFormPage } from "@/components/bags/BagProductionFormPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Bag Production" };

export default function Page({ params }: PageProps) {
  return <BagProductionFormPage batchId={params.id} />;
}
