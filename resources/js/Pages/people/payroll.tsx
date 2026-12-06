import { PayrollListMysql } from "@/components/payroll/PayrollListMysql";

export default function Page(props: Parameters<typeof PayrollListMysql>[0]) {
  return <PayrollListMysql {...props} />;
}
