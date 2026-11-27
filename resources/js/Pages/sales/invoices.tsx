import { InvoiceListMysql } from "@/components/sales/InvoiceListMysql";

export default function Page(props: Parameters<typeof InvoiceListMysql>[0]) {
  return <InvoiceListMysql {...props} />;
}
