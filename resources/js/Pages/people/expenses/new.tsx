import { ExpenseFormMysql } from "@/components/payroll/ExpenseFormMysql";

export default function Page(props: Parameters<typeof ExpenseFormMysql>[0]) {
  return <ExpenseFormMysql {...props} />;
}
