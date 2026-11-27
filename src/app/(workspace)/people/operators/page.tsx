import type { Metadata } from "next";
import { OperatorsPage } from "@/components/payroll/OperatorsPage";

export const metadata: Metadata = { title: "Machine Operators" };

export default function Page() {
  return <OperatorsPage />;
}
