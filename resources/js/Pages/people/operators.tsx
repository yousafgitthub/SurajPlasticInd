import { OperatorsMysql } from "@/components/payroll/OperatorsMysql";

export default function Page(props: Parameters<typeof OperatorsMysql>[0]) {
  return <OperatorsMysql {...props} />;
}
