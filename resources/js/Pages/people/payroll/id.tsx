import { PayrollDetailMysql } from "@/components/payroll/PayrollDetailMysql";

export default function Page(props: Parameters<typeof PayrollDetailMysql>[0]) {
  return <PayrollDetailMysql {...props} />;
}
