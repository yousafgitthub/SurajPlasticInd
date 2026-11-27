import type { Metadata } from "next";
import { PayrollPage } from "@/components/payroll/PayrollPage";

export const metadata: Metadata = { title: "Payroll" };

export default function Page() {
  return <PayrollPage />;
}
