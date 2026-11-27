import { PaymentFormMysql } from "@/components/sales/PaymentFormMysql";

export default function Page(props: Parameters<typeof PaymentFormMysql>[0]) {
  return <PaymentFormMysql {...props} />;
}
