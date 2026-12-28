import { Download } from "lucide-react";
import { OutlineButton } from "@/components/ui/Button";
import { t } from "@/lib/labels";
import { downloadReportExcel, type ReportExportPayload } from "@/lib/reportDownload";

export function ListExcelButton({
  payload,
  disabled,
}: {
  payload: ReportExportPayload;
  disabled?: boolean;
}) {
  return (
    <OutlineButton
      type="button"
      disabled={disabled || payload.rows.length === 0}
      title={payload.rows.length === 0 ? t("excelEmpty") : t("excelDownload")}
      onClick={() => downloadReportExcel(payload)}
    >
      <Download className="h-4 w-4" aria-hidden />
      {t("excel")}
    </OutlineButton>
  );
}
