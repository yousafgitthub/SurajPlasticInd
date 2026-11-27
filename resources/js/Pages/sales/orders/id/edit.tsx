import { OrderFormMysql } from "@/components/sales/OrderFormMysql";

export default function Page(props: Parameters<typeof OrderFormMysql>[0]) {
  return <OrderFormMysql {...props} />;
}
