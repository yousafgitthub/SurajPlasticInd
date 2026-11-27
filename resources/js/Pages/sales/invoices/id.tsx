import { InvoiceDetailMysql } from "@/components/sales/InvoiceDetailMysql";

export default function Page(props: Parameters<typeof InvoiceDetailMysql>[0]) {
  return <InvoiceDetailMysql {...props} />;
}
