import { Link } from "@inertiajs/react";
import { useMemo } from "react";
import { DataTable, FilterSelect, SummaryCard } from "@/components/ui";
import { useServerRange } from "@/reports/useServerRange";
import { formatDisplayDate, formatKg } from "@/lib/format";
import { ReportBars, ReportDonut, withPalette } from "@/reports/charts";
import {
  aggregateBagMysql,
  aggregateDanaMysql,
  type BagMysqlBatch,
  type DanaMysqlBatch,
} from "@/reports/mysqlProduction";
import type { ReportExportPayload } from "@/lib/reportDownload";
import { t } from "@/lib/labels";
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
    title: t("reportDanaProduction"),
    headers: [t("date"), t("batch"), t("hall"), t("machine"), t("operator"), t("inputKg"), t("goodDanaKg"), t("scrapKg"), t("differenceInKg")],
    rows: data.batches.map((batch) => [
      formatDisplayDate(batch.date),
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
      t("totals"),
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
      title={t("reportDanaProduction")}
      description={t("reportDanaProductionHelp")}
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label={t("input")} value={`${formatKg(data.totals.inputKg)} ${t("kg")}`} />
          <SummaryCard label={t("goodOutput")} value={`${formatKg(data.totals.goodKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("scrap")} value={`${formatKg(data.totals.scrapKg)} ${t("kg")}`} tone="warning" />
          <SummaryCard label={t("differenceInKg")} value={`${formatKg(data.totals.unaccountedKg)} ${t("kg")}`} tone="blue" />
        </>
      }
    >
      <p className="text-sm text-brand-muted">{t("danaDifferenceHelp")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("outputMix")}>
          <ReportDonut
            slices={withPalette([
              { id: "white", label: t("washingWhite"), value: data.totals.whiteKg },
              { id: "color", label: t("washingColorful"), value: data.totals.colorfulKg },
              { id: "self", label: t("selfWaste"), value: data.totals.selfWasteKg },
              { id: "scrap", label: t("scrap"), value: data.totals.scrapKg },
            ])}
            centerLabel={t("goodPlusScrap")}
            centerValue={`${formatKg(data.totals.goodKg + data.totals.scrapKg)} ${t("kg")}`}
          />
        </ReportSection>
        <ReportSection title={t("hallWise")}>
          <ReportBars
            rows={withPalette(data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.goodKg ?? 0 })))}
          />
        </ReportSection>
      </div>
      <ReportSection title={t("machineWise")}>
        <DataTable
          columns={[
            { id: "name", header: t("machine"), cell: (r) => r.name },
            { id: "in", header: t("inputKg"), align: "right", cell: (r) => formatKg(r.inputKg) },
            { id: "good", header: t("goodDanaKg"), align: "right", cell: (r) => formatKg(r.goodKg) },
            { id: "scrap", header: t("scrapKg"), align: "right", cell: (r) => formatKg(r.scrapKg) },
          ]}
          rows={data.machineRows}
          rowKey={(r) => r.id}
          emptyTitle={t("noDanaProduction")}
        />
      </ReportSection>
      <ReportSection title={t("operatorWise")}>
        <DataTable
          columns={[
            { id: "name", header: t("operator"), cell: (r) => r.name },
            { id: "in", header: t("inputKg"), align: "right", cell: (r) => formatKg(r.inputKg) },
            { id: "good", header: t("goodDanaKg"), align: "right", cell: (r) => formatKg(r.goodKg) },
            { id: "scrap", header: t("scrapKg"), align: "right", cell: (r) => formatKg(r.scrapKg) },
          ]}
          rows={data.operatorRows}
          rowKey={(r) => r.id}
          emptyTitle={t("noOperatorActivity")}
        />
      </ReportSection>
      <ReportSection title={t("batchList")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (r) => formatDisplayDate(r.date) },
            {
              id: "number",
              header: t("batch"),
              cell: (r) => (
                <Link href={r.href} className="font-medium text-brand-emerald hover:underline">
                  {r.number}
                </Link>
              ),
            },
            { id: "hall", header: t("hall"), cell: (r) => r.hallName },
            { id: "machine", header: t("machine"), cell: (r) => r.machineName },
            { id: "op", header: t("operator"), cell: (r) => r.operator },
            { id: "in", header: t("input"), align: "right", cell: (r) => formatKg(r.totalInputKg) },
            { id: "good", header: t("goodOutput"), align: "right", cell: (r) => formatKg(r.totalGoodOutputKg) },
            { id: "waste", header: t("scrap"), align: "right", cell: (r) => formatKg(r.totalWasteKg) },
            { id: "un", header: t("differenceInKg"), align: "right", cell: (r) => formatKg(r.unaccountedKg) },
          ]}
          rows={data.batches}
          rowKey={(r) => String(r.id)}
          emptyTitle={t("noDanaProduction")}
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
    title: t("reportBagProduction"),
    headers: [t("date"), t("batch"), t("product"), t("hall"), t("machine"), t("danaKg"), t("finishedKg"), t("difference"), t("wasteKg")],
    rows: data.batches.map((batch) => [
      formatDisplayDate(batch.date),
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
      t("totals"),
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
      title={t("reportBagProduction")}
      description={t("reportBagProductionHelp")}
      range={range}
      onRangeChange={setRange}
      filters={
        options.products?.length ? (
          <FilterSelect label={t("product")} value={filters.product_id} onChange={(event) => applyFilter("product_id", event.target.value)}>
            <option value="">{t("allProducts")}</option>
            {options.products.map((row) => (
              <option key={row.id} value={String(row.id)}>
                {row.name}
              </option>
            ))}
          </FilterSelect>
        ) : null
      }
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label={t("danaConsumed")} value={`${formatKg(data.totals.danaKg)} ${t("kg")}`} />
          <SummaryCard label={t("finishedBags")} value={`${formatKg(data.totals.finishedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("difference")} value={`${formatKg(data.totals.differenceKg ?? data.totals.finishedKg - data.totals.danaKg)} ${t("kg")}`} tone="blue" />
          <SummaryCard label={t("waste")} value={`${formatKg(data.totals.wasteKg)} ${t("kg")}`} tone="warning" />
        </>
      }
    >
      <p className="text-sm text-brand-muted">{t("bagDifferenceHelp")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("productWise")}>
          <ReportBars
            rows={withPalette(data.productRows.map((row) => ({ id: row.id, label: row.name, value: row.finishedKg })))}
          />
        </ReportSection>
        <ReportSection title={t("danaConsumption")}>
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
      <ReportSection title={t("hallMachine")}>
        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            columns={[
              { id: "name", header: t("hall"), cell: (r) => r.name },
              { id: "fin", header: t("finishedKg"), align: "right", cell: (r) => formatKg(r.finishedKg) },
              { id: "waste", header: t("waste"), align: "right", cell: (r) => formatKg(r.wasteKg) },
            ]}
            rows={data.hallRows}
            rowKey={(r) => r.id}
            emptyTitle={t("noHallActivity")}
          />
          <DataTable
            columns={[
              { id: "name", header: t("machine"), cell: (r) => r.name },
              { id: "fin", header: t("finishedKg"), align: "right", cell: (r) => formatKg(r.finishedKg) },
              { id: "waste", header: t("waste"), align: "right", cell: (r) => formatKg(r.wasteKg) },
            ]}
            rows={data.machineRows}
            rowKey={(r) => r.id}
            emptyTitle={t("noMachineActivity")}
          />
        </div>
      </ReportSection>
      <ReportSection title={t("batchList")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (r) => formatDisplayDate(r.date) },
            {
              id: "number",
              header: t("batch"),
              cell: (r) => (
                <Link href={r.href} className="font-medium text-brand-emerald hover:underline">
                  {r.number}
                </Link>
              ),
            },
            { id: "product", header: t("product"), cell: (r) => r.productName },
            { id: "hall", header: t("hall"), cell: (r) => r.hallName },
            { id: "machine", header: t("machine"), cell: (r) => r.machineName },
            { id: "dana", header: t("danaKg"), align: "right", cell: (r) => formatKg(r.totalDanaKg) },
            { id: "fin", header: t("finishedKg"), align: "right", cell: (r) => formatKg(r.finishedKg) },
            { id: "diff", header: t("difference"), align: "right", cell: (r) => formatKg(r.differenceKg ?? r.finishedKg - r.totalDanaKg) },
            { id: "waste", header: t("waste"), align: "right", cell: (r) => formatKg(r.wasteKg) },
          ]}
          rows={data.batches}
          rowKey={(r) => String(r.id)}
          emptyTitle={t("noBagProduction")}
        />
      </ReportSection>
    </ReportShell>
  );
}
