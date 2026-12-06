import { usePage } from "@inertiajs/react";
import { Printer } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { OutlineButton, PrimaryButton } from "@/components/ui/Button";
import { normalizeCompany, type CompanyProfile } from "@/lib/brand";
import type { SalesInvoiceReceipt } from "./salesMysqlTypes";
import { SalesThermalReceipt } from "./SalesThermalReceipt";
import { printInvoiceReceipt } from "./salesThermalReceiptPrint";

type Props = {
  open: boolean;
  receipt: SalesInvoiceReceipt | null;
  onClose: () => void;
};

export function InvoiceReceiptPrintDialog({ open, receipt, onClose }: Props) {
  const company = normalizeCompany(usePage<{ company?: CompanyProfile }>().props.company);

  if (!receipt) {
    return null;
  }

  return (
    <Modal
      open={open}
      title="Print receipt"
      description="Preview uses the default receipt language from Settings."
      onClose={onClose}
      size="md"
      footer={
        <>
          <OutlineButton type="button" onClick={onClose}>
            Close
          </OutlineButton>
          <PrimaryButton
            type="button"
            onClick={() => printInvoiceReceipt(receipt, { locale: company.receiptLanguage, company })}
          >
            <Printer className="h-4 w-4" aria-hidden />
            Print
          </PrimaryButton>
        </>
      }
    >
      <div className="receipt-preview-frame">
        <SalesThermalReceipt receipt={receipt} company={company} locale={company.receiptLanguage} />
      </div>
    </Modal>
  );
}
