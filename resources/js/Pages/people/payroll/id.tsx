import { PayrollDetailPage } from "@/components/payroll/PayrollDetailPage";

export default function Page({ id }: { id: string }) {
  return <PayrollDetailPage payrollId={id} />;
}
