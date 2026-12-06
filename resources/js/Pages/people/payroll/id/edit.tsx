import { PayrollFormMysql } from "@/components/payroll/PayrollFormMysql";

export default function Page(props: Parameters<typeof PayrollFormMysql>[0]) {
  return <PayrollFormMysql {...props} />;
}
