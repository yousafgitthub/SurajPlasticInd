import type { Metadata } from "next";
import { Suspense } from "react";
import { PeopleKhataPage } from "@/components/people/PeopleKhataPage";
import { LoadingState } from "@/components/ui";

export const metadata: Metadata = { title: "People & Khata" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading people" />}>
      <PeopleKhataPage />
    </Suspense>
  );
}
