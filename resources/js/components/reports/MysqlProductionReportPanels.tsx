import { Link } from "@inertiajs/react";
import { useMemo } from "react";
import { DataTable, FilterSelect, SummaryCard } from "@/components/ui";
import { useServerRange } from "@/reports/useServerRange";
import { formatKg } from "@/lib/format";
import { ReportBars, ReportDonut, withPalette } from "@/reports/charts";
import {
  aggregateBagMysql,
  aggregateDanaMysql,
  type BagMysqlBatch,
  type DanaMysqlBatch,
} from "@/reports/mysqlProduction";
import type { ReportExportPayload } from "@/lib/reportDownload";
import { ReportSection, ReportShell } from "./ReportShell";

function useRange() {
  const server = useServerRange();
  return {
    range: server.range,
    setRange: server.applyRange,
    filters: server.filters,
    options: server.options,
    applyFilter: server.applyFilter,
  };
}

export function DanaProductionMysqlReportPanel({
  report,
}: {
  report: { batches: DanaMysqlBatch[]; formula: string };
}) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregateDanaMysql(report.batches, range), [report.batches, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "dana-production-report",
    title: "Dana Production Report",
    headers: ["Date", "Batch", "Hall", "Machine", "Operator", "Input KG", "Good KG", "Scrap KG", "Unaccounted KG"],
    rows: data.batches.map((batch) => [
      batch.date,
      batch.number,
      batch.hallName,
      batch.machineName,
      batch.operator,
      formatKg(batch.totalInputKg),
      formatKg(batch.totalGoodOutputKg),
      formatKg(batch.totalWasteKg),
      formatKg(batch.unaccountedKg),
    ]),
    totalRow: [
      "",
      "Totals",
      "",
      "",
      "",
      formatKg(data.totals.inputKg),
      formatKg(data.totals.goodKg),
      formatKg(data.totals.scrapKg),
      formatKg(data.totals.unaccountedKg),
    ],
  }), [data]);

  return (
    <ReportShell
      title="Dana Production Report"
      description="Posted Dana batches from MySQL. Unaccounted KG = input − good Dana − scrap."
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote="Self-Waste Dana is good output. Scrap is not unaccounted. Purchases, sales, expenses, and payments are not included."
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Input" value={`${formatKg(data.totals.inputKg)} KG`} />
          <SummaryCard label="Good output" value={`${formatKg(data.totals.goodKg)} KG`} tone="emerald" />
          <SummaryCard label="Scrap" value={`${formatKg(data.totals.scrapKg)} KG`} tone="warning" />
          <SummaryCard label="Unaccounted" value={`${formatKg(data.totals.unaccountedKg)} KG`} tone="blue" />
        </>
      }
    >
      <p className="text-sm text-brand-muted">{report.formula}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="Output mix">
          <ReportDonut
            slices={withPalette([
              { id: "white", label: "Washing White", value: data.totals.whiteKg },
              { id: "color", label: "Washing Colorful", value: data.totals.colorfulKg },
              { id: "self", label: "Self-Waste", value: data.totals.selfWasteKg },
              { id: "scrap", label: "Scrap", value: data.totals.scrapKg },
            ])}
            centerLabel="Good+Scrap"
            centerValue={`${formatKg(data.totals.goodKg + data.totals.scrapKg)} KG`}
          />
        </ReportSection>
        <ReportSection title="Hall-wise">
          <ReportBars
            rows={withPalette(data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.goodKg ?? 0 })))}
          />
        </ReportSection>
      </div>
      <ReportSection title="Machine-wise">
        <DataTable
          columns={[
            { id: "name", header: "Machine", cell: (r) => r.name },
            { id: "in", header: "Input KG", align: "right", cell: (r) => formatKg(r.inputKg) },
            { id: "good", header: "Good KG", align: "right", cell: (r) => formatKg(r.goodKg) },
            { id: "scrap", header: "Scrap KG", align: "right", cell: (r) => formatKg(r.scrapKg) },
          ]}
          rows={data.machineRows}
          rowKey={(r) => r.id}
          emptyTitle="No Dana production"
        />
      </ReportSection>
      <ReportSection title="Operator-wise">
        <DataTable
          columns={[
            { id: "name", header: "Operator", cell: (r) => r.name },
            { id: "in", header: "Input KG", align: "right", cell: (r) => formatKg(r.inputKg) },
            { id: "good", header: "Good KG", align: "right", cell: (r) => formatKg(r.goodKg) },
            { id: "scrap", header: "Scrap KG", align: "right", cell: (r) => formatKg(r.scrapKg) },
          ]}
          rows={data.operatorRows}
          rowKey={(r) => r.id}
          emptyTitle="No operator activity"
        />
      </ReportSection>
      <ReportSection title="Batches">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            {
              id: "number",
              header: "Batch",
              cell: (r) => (
                <Link href={r.href} className="font-medium text-brand-emerald hover:underline">
                  {r.number}
                </Link>
              ),
            },
            { id: "hall", header: "Hall", cell: (r) => r.hallName },
            { id: "machine", header: "Machine", cell: (r) => r.machineName },
            { id: "op", header: "Operator", cell: (r) => r.operator },
            { id: "in", header: "Input", align: "right", cell: (r) => formatKg(r.totalInputKg) },
            { id: "good", header: "Good", align: "right", cell: (r) => formatKg(r.totalGoodOutputKg) },
            { id: "waste", header: "Scrap", align: "right", cell: (r) => formatKg(r.totalWasteKg) },
            { id: "un", header: "Unaccounted", align: "right", cell: (r) => formatKg(r.unaccountedKg) },
          ]}
          rows={data.batches}
          rowKey={(r) => String(r.id)}
          emptyTitle="No posted Dana batches"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function BagProductionMysqlReportPanel({
  report,
}: {
  report: { batches: BagMysqlBatch[]; formula: string };
}) {
  const { range, setRange, filters, options, applyFilter } = useRange();
  const data = useMemo(() => aggregateBagMysql(report.batches, range), [report.batches, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "bag-production-report",
    title: "Bag Production Report",
    headers: ["Date", "Batch", "Product", "Hall", "Machine", "Dana KG", "Finished KG", "Difference KG", "Waste KG"],
    rows: data.batches.map((batch) => [
      batch.date,
      batch.number,
      batch.productName,
      batch.hallName,
      batch.machineName,
      formatKg(batch.totalDanaKg),
      formatKg(batch.finishedKg),
      formatKg(batch.differenceKg ?? batch.finishedKg - batch.totalDanaKg),
      formatKg(batch.wasteKg),
    ]),
    totalRow: [
      "",
      "Totals",
      "",
      "",
      "",
      formatKg(data.totals.danaKg),
      formatKg(data.totals.finishedKg),
      formatKg(data.totals.differenceKg ?? data.totals.finishedKg - data.totals.danaKg),
      formatKg(data.totals.wasteKg),
    ],
  }), [data]);

  return (
    <ReportShell
      title="Bag Production Report"
      description="Posted bag batches. Difference = finished − Dana consumed. Waste = max(0, Dana consumed − finished)."
      range={range}
      onRangeChange={setRange}
      filters={
        options.products?.length ? (
          <FilterSelect label="Product" value={filters.product_id} onChange={(event) => applyFilter("product_id", event.target.value)}>
            <option value="">All products</option>
            {options.products.map((row) => (
              <option key={row.id} value={String(row.id)}>
                {row.name}
              </option>
            ))}
          </FilterSelect>
        ) : null
      }
      dataReady
      sourceNote="Finished output can exceed Dana consumed. Positive difference is not waste. Purchases, sales, expenses, and payments are not included."
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Dana consumed" value={`${formatKg(data.totals.danaKg)} KG`} />
          <SummaryCard label="Finished bags" value={`${formatKg(data.totals.finishedKg)} KG`} tone="emerald" />
          <SummaryCard label="Difference" value={`${formatKg(data.totals.differenceKg ?? data.totals.finishedKg - data.totals.danaKg)} KG`} tone="blue" />
          <SummaryCard label="Waste" value={`${formatKg(data.totals.wasteKg)} KG`} tone="warning" />
        </>
      }
    >
      <p className="text-sm text-brand-muted">{report.formula}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="Product-wise">
          <ReportBars
            rows={withPalette(data.productRows.map((row) => ({ id: row.id, label: row.name, value: row.finishedKg })))}
          />
        </ReportSection>
        <ReportSection title="Dana consumption">
          <ReportBars
            rows={withPalette(
              data.danaRows.slice(0, 8).map((row) => ({
                id: row.key,
                label: `${row.type} · ${row.color}`,
                value: row.kg,
              })),
            )}
          />
        </ReportSection>
      </div>
      <ReportSection title="Hall / machine">
        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            columns={[
              { id: "name", header: "Hall", cell: (r) => r.name },
              { id: "fin", header: "Finished", align: "right", cell: (r) => formatKg(r.finishedKg) },
              { id: "waste", header: "Waste", align: "right", cell: (r) => formatKg(r.wasteKg) },
            ]}
            rows={data.hallRows}
            rowKey={(r) => r.id}
            emptyTitle="No hall activity"
          />
          <DataTable
            columns={[
              { id: "name", header: "Machine", cell: (r) => r.name },
              { id: "fin", header: "Finished", align: "right", cell: (r) => formatKg(r.finishedKg) },
              { id: "waste", header: "Waste", align: "right", cell: (r) => formatKg(r.wasteKg) },
            ]}
            rows={data.machineRows}
            rowKey={(r) => r.id}
            emptyTitle="No machine activity"
          />
        </div>
      </ReportSection>
      <ReportSection title="Batches">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            {
              id: "number",
              header: "Batch",
              cell: (r) => (
                <Link href={r.href} className="font-medium text-brand-emerald hover:underline">
                  {r.number}
                </Link>
              ),
            },
            { id: "product", header: "Product", cell: (r) => r.productName },
            { id: "hall", header: "Hall", cell: (r) => r.hallName },
            { id: "machine", header: "Machine", cell: (r) => r.machineName },
            { id: "dana", header: "Dana", align: "right", cell: (r) => formatKg(r.totalDanaKg) },
            { id: "fin", header: "Finished", align: "right", cell: (r) => formatKg(r.finishedKg) },
            { id: "diff", header: "Difference", align: "right", cell: (r) => formatKg(r.differenceKg ?? r.finishedKg - r.totalDanaKg) },
            { id: "waste", header: "Waste", align: "right", cell: (r) => formatKg(r.wasteKg) },
          ]}
          rows={data.batches}
          rowKey={(r) => String(r.id)}
          emptyTitle="No posted bag batches"
        />
      </ReportSection>
    </ReportShell>
  );
}
