import { ExpensesMysql } from "@/components/payroll/ExpensesMysql";

export default function Page(props: Parameters<typeof ExpensesMysql>[0]) {
  return <ExpensesMysql {...props} />;
}
