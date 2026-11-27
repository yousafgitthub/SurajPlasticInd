import type { Metadata } from "next";
import { PayrollDetailPage } from "@/components/payroll/PayrollDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Payroll Detail" };

export default function Page({ params }: PageProps) {
  return <PayrollDetailPage payrollId={params.id} />;
}
