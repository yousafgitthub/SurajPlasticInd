import type { Metadata } from "next";
import { Suspense } from "react";
import { SortingPage } from "@/components/rawPlastic/SortingPage";
import { LoadingState } from "@/components/ui";

export const metadata: Metadata = { title: "Plastic Sorting" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading sorting" />}>
      <SortingPage />
    </Suspense>
  );
}
