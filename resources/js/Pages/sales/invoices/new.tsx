import { InvoiceFormMysql } from "@/components/sales/InvoiceFormMysql";

export default function Page(props: Parameters<typeof InvoiceFormMysql>[0]) {
  return <InvoiceFormMysql {...props} />;
}
