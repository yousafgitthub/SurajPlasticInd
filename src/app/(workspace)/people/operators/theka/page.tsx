import type { Metadata } from "next";
import { ThekaPage } from "@/components/payroll/ThekaPage";

export const metadata: Metadata = { title: "Dana Machine Theka" };

export default function Page() {
  return <ThekaPage />;
}
