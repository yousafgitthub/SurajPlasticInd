import type { DateRange } from "@/components/ui";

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
  const generated = new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi" });
  const rangeText =
    payload.range?.from || payload.range?.to
      ? `Period: ${payload.range.from || "…"} to ${payload.range.to || "…"}`
      : "";

  const headCells = payload.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyRows = payload.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
    .join("");
  const totalRow = payload.totalRow?.length
    ? `<tr class="total">${payload.totalRow.map((cell) => `<td><strong>${escapeHtml(cell)}</strong></td>`).join("")}</tr>`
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