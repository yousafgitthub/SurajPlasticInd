import type { DateRange } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

const BRAND = "New Suraj Plastic Industry";

function escapeCsv(value: string | number): string {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function escapeHtml(value: string | number): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type ReportExportPayload = {
  fileName: string;
  title: string;
  range?: DateRange;
  headers: string[];
  rows: (string | number)[][];
  totalRow?: (string | number)[];
};

export function downloadReportExcel(payload: ReportExportPayload): void {
  const cell = (value: string | number) => {
    const isNumber = typeof value === "number" && Number.isFinite(value);
    const type = isNumber ? "Number" : "String";
    const text = isNumber ? String(value) : escapeHtml(value);
    return `<Cell><Data ss:Type="${type}">${text}</Data></Cell>`;
  };
  const rowXml = (row: (string | number)[]) => `<Row>${row.map(cell).join("")}</Row>`;
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Sheet1"><Table>
${rowXml(payload.headers)}
${payload.rows.map(rowXml).join("\n")}
${payload.totalRow?.length ? rowXml(payload.totalRow) : ""}
</Table></Worksheet></Workbook>`;
  const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const base = payload.fileName.replace(/\.(csv|xls|xlsx)$/i, "");
  link.download = `${base}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadReportCsv(payload: ReportExportPayload): void {
  const lines = [payload.headers.map(escapeCsv).join(",")];
  for (const row of payload.rows) {
    lines.push(row.map(escapeCsv).join(","));
  }
  if (payload.totalRow?.length) {
    lines.push(payload.totalRow.map(escapeCsv).join(","));
  }
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = payload.fileName.endsWith(".csv") ? payload.fileName : `${payload.fileName}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadReportPdf(payload: ReportExportPayload): void {
  const generated = formatDateTime(new Date().toISOString());
  const rangeText =
    payload.range?.from || payload.range?.to
      ? `Period: ${payload.range.from || "…"} to ${payload.range.to || "…"}`
      : "";

  const isNumericCell = (value: string | number) =>
    typeof value === "number" || /^(PKR\s+)?-?[\d,]+(\.\d+)?(\s+KG)?$/.test(String(value).trim());
  const headCells = payload.headers
    .map((header, index) => {
      const numeric = payload.rows.some((row) => isNumericCell(row[index] ?? ""));
      return `<th${numeric ? ' class="num"' : ""}>${escapeHtml(header)}</th>`;
    })
    .join("");
  const bodyRows = payload.rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td${isNumericCell(cell) ? ' class="num"' : ""}>${escapeHtml(cell)}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  const totalRow = payload.totalRow?.length
    ? `<tr class="total">${payload.totalRow
        .map((cell) => `<td${isNumericCell(cell) ? ' class="num"' : ""}><strong>${escapeHtml(cell)}</strong></td>`)
        .join("")}</tr>`
    : "";

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(payload.title)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  .meta { font-size: 10px; color: #444; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; }
  td.num, th.num { text-align: right; }
  tr.total td { border-top: 2px solid #333; }
</style></head><body>
  <h1>${escapeHtml(BRAND)}</h1>
  <h2 style="font-size:13px;margin:0 0 8px;">${escapeHtml(payload.title)}</h2>
  <p class="meta">${escapeHtml(rangeText)}${rangeText ? " · " : ""}Generated: ${escapeHtml(generated)}</p>
  <table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}${totalRow}</tbody></table>
</body></html>`;

  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  frame.contentWindow?.focus();
  frame.contentWindow?.print();
  window.setTimeout(() => frame.remove(), 1000);
}