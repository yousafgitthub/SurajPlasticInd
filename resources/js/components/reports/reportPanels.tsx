"use client";

import { useMemo, useState } from "react";
import {
  DataTable,
  Pagination,
  SearchInput,
  SummaryCard,
  type Column,
  type DateRange,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import {
  bagProductionReport,
  danaProductionReport,
  danaPurchaseReport,
  danaStockReport,
  expenseReport,
  financialOverview,
  finishedStockReport,
  khataReport,
  payrollReport,
  rawPlasticReport,
  salesReport,
  stockReport,
  supplierPlasticReport,
  wasteReport,
} from "@/reports/aggregations";
import { ReportBars, ReportDonut, withPalette } from "@/reports/charts";
import { matchesQuery, pageSlice } from "@/reports/filters";
import { useFactoryStore } from "@/store/FactoryStore";
import type { ReportExportPayload } from "@/lib/reportDownload";
import { ReportSection, ReportShell } from "./ReportShell";

const PAGE_SIZE = 10;

function useRange() {
  return useState<DateRange>({ from: "", to: "" });
}

export function RawPlasticReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => rawPlasticReport(state, range), [state, range]);
  const rows = pageSlice(data.receipts, page, PAGE_SIZE);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "waste-purchase-report",
    title: "Waste Purchase Report",
    headers: ["Date", "Receipt", "Supplier", "KG", "Amount (PKR)"],
    rows: data.receipts.map((r) => [
      r.date,
      r.number,
      state.people.find((p) => p.id === r.personId)?.name ?? "—",
      formatKg(r.totalKg),
      formatRs(r.totalAmount),
    ]),
    totalRow: ["", "", "Totals", formatKg(data.totalReceivedKg), formatRs(data.totalReceivedAmount)],
  }), [data, state.people]);

  const columns: Column<(typeof data.receipts)[number]>[] = [
    { id: "date", header: "Date", cell: (r) => r.date, sortValue: (r) => r.date },
    { id: "number", header: "Receipt", cell: (r) => r.number },
    {
      id: "supplier",
      header: "Supplier",
      cell: (r) => state.people.find((p) => p.id === r.personId)?.name ?? "—",
    },
    { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.totalKg) },
    { id: "amount", header: "Amount", align: "right", cell: (r) => formatRs(r.totalAmount) },
  ];

  return (
    <ReportShell
      title="Waste Purchase Report"
      description="Posted plastic/waste receipts, material breakdown, and sorted versus unsorted stock."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Received KG" value={`${formatKg(data.totalReceivedKg)} KG`} />
          <SummaryCard label="Received amount" value={formatRs(data.totalReceivedAmount)} tone="blue" />
          <SummaryCard label="Sorted stock" value={`${formatKg(data.sortedStockKg)} KG`} tone="emerald" />
          <SummaryCard label="Unsorted stock" value={`${formatKg(data.unsortedStockKg)} KG`} tone="warning" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="Material / color (period)">
          <ReportBars
            rows={withPalette(
              data.materialRows.slice(0, 8).map((row) => ({
                id: row.key,
                label: `${row.material} · ${row.color}`,
                value: row.kg,
              })),
            )}
          />
        </ReportSection>
        <ReportSection title="Stock split (current)">
          <ReportDonut
            slices={withPalette([
              { id: "sorted", label: "Sorted", value: data.sortedStockKg },
              { id: "unsorted", label: "Unsorted", value: data.unsortedStockKg },
            ])}
            centerLabel="Stock"
            centerValue={`${formatKg(data.sortedStockKg + data.unsortedStockKg)} KG`}
          />
        </ReportSection>
      </div>
      <ReportSection title="Receipts by date">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No posted receipts"
          emptyDescription="Adjust the date range or post plastic receipts."
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.receipts.length} onPageChange={setPage} />
      </ReportSection>
      <ReportSection title="Sorting yield">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Batch", cell: (r) => r.number },
            { id: "input", header: "Input KG", align: "right", cell: (r) => formatKg(r.inputKg) },
            { id: "sorted", header: "Sorted KG", align: "right", cell: (r) => formatKg(r.sortedKg) },
            { id: "rem", header: "Remainder KG", align: "right", cell: (r) => formatKg(r.remainderKg) },
            { id: "yield", header: "Yield %", align: "right", cell: (r) => `${r.yieldPct}%` },
          ]}
          rows={data.sortingRows}
          rowKey={(r) => r.id}
          emptyTitle="No posted sorting"
          emptyDescription="Sorting batches in range will appear here."
        />
      </ReportSection>
    </ReportShell>
  );
}

export function SupplierPlasticReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rowsAll = useMemo(
    () =>
      supplierPlasticReport(state, range).filter((row) =>
        matchesQuery(`${row.name} ${row.personId}`, query),
      ),
    [state, range, query],
  );
  const rows = pageSlice(rowsAll, page, PAGE_SIZE);
  const totalKg = rowsAll.reduce((sum, row) => sum + row.kg, 0);
  const totalAmount = rowsAll.reduce((sum, row) => sum + row.amount, 0);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "supplier-plastic-summary",
    title: "Supplier-wise Waste Purchase Summary",
    headers: ["Supplier", "Receipts", "KG", "Amount (PKR)", "Paid (PKR)", "Outstanding (PKR)"],
    rows: rowsAll.map((row) => [
      row.name,
      String(row.receiptCount),
      formatKg(row.kg),
      formatRs(row.amount),
      formatRs(row.paid),
      formatRs(row.outstanding),
    ]),
    totalRow: ["Totals", "", formatKg(totalKg), formatRs(totalAmount), "", ""],
  }), [rowsAll, totalKg, totalAmount]);

  return (
    <ReportShell
      title="Supplier-wise Plastic Reports"
      description="Posted plastic receipts grouped by supplier."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search supplier" />}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Suppliers" value={String(rowsAll.length)} />
          <SummaryCard label="Received KG" value={`${formatKg(totalKg)} KG`} />
          <SummaryCard label="Amount" value={formatRs(totalAmount)} tone="blue" />
        </>
      }
    >
      <ReportSection title="Supplier totals">
        <div className="mb-4">
          <ReportBars
            rows={withPalette(
              rowsAll.slice(0, 8).map((row) => ({ id: row.personId, label: row.name, value: row.kg })),
            )}
          />
        </div>
        <DataTable
          columns={[
            { id: "name", header: "Supplier", cell: (r) => r.name },
            { id: "count", header: "Receipts", align: "right", cell: (r) => String(r.receiptCount) },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.kg) },
            { id: "amount", header: "Amount", align: "right", cell: (r) => formatRs(r.amount) },
            { id: "paid", header: "Paid", align: "right", cell: (r) => formatRs(r.paid) },
            { id: "out", header: "Outstanding", align: "right", cell: (r) => formatRs(r.outstanding) },
          ]}
          rows={rows}
          rowKey={(r) => r.personId}
          loading={!ready}
          emptyTitle="No supplier activity"
          emptyDescription="Posted receipts in this period will group here."
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={rowsAll.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function DanaProductionReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => danaProductionReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "dana-production-report",
    title: "Dana Production Report",
    headers: ["Date", "Batch", "Hall", "Machine", "Operator", "Input KG", "Good KG", "Scrap KG", "Unaccounted KG"],
    rows: data.batches.map((batch) => [
      batch.date,
      batch.number,
      state.halls.find((h) => h.id === batch.hallId)?.name ?? batch.hallId,
      state.machines.find((m) => m.id === batch.machineId)?.name ?? batch.machineId,
      batch.operator || "—",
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
  }), [data, state.halls, state.machines]);

  return (
    <ReportShell
      title="Dana Production Report"
      description="Posted Dana batches by hall, machine and operator."
      range={range}
      onRangeChange={setRange}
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
            rows={withPalette(data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.goodKg })))}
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
          loading={!ready}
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
            { id: "number", header: "Batch", cell: (r) => r.number },
            { id: "hall", header: "Hall", cell: (r) => state.halls.find((h) => h.id === r.hallId)?.name ?? r.hallId },
            { id: "machine", header: "Machine", cell: (r) => state.machines.find((m) => m.id === r.machineId)?.name ?? r.machineId },
            { id: "op", header: "Operator", cell: (r) => r.operator || "—" },
            { id: "in", header: "Input", align: "right", cell: (r) => formatKg(r.totalInputKg) },
            { id: "good", header: "Good", align: "right", cell: (r) => formatKg(r.totalGoodOutputKg) },
            { id: "waste", header: "Scrap", align: "right", cell: (r) => formatKg(r.totalWasteKg) },
            { id: "un", header: "Unaccounted", align: "right", cell: (r) => formatKg(r.unaccountedKg) },
          ]}
          rows={data.batches}
          rowKey={(r) => r.id}
          emptyTitle="No posted Dana batches"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function DanaStockReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => danaStockReport(state), [state]);
  const movements = useMemo(
    () =>
      data.movements.filter((row) => {
        const day = row.at.slice(0, 10);
        if (range.from && day < range.from) return false;
        if (range.to && day > range.to) return false;
        return true;
      }),
    [data.movements, range],
  );

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "dana-stock-report",
    title: "Dana Stock Report",
    headers: ["Dana type", "Color", "Manufactured KG", "Purchased KG", "Available KG"],
    rows: data.typeRows.map((row) => [
      row.type,
      row.color,
      formatKg(row.manufacturedKg),
      formatKg(row.purchasedKg),
      formatKg(row.availableKg),
    ]),
    totalRow: ["", "Total", formatKg(data.manufacturedTotal), formatKg(data.purchasedTotal), formatKg(data.totalAvailable)],
  }), [data]);

  return (
    <ReportShell
      title="Dana Stock Report"
      description="Current Dana availability, source split, and movement history."
      range={range}
      onRangeChange={setRange}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Available" value={`${formatKg(data.totalAvailable)} KG`} />
          <SummaryCard label="Manufactured" value={`${formatKg(data.manufacturedTotal)} KG`} tone="emerald" />
          <SummaryCard label="Purchased" value={`${formatKg(data.purchasedTotal)} KG`} tone="blue" />
          <SummaryCard label="Bag consumption" value={`${formatKg(data.bagConsumptionKg)} KG`} tone="warning" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="By type / color">
          <ReportBars
            rows={withPalette(
              data.typeRows.slice(0, 8).map((row) => ({
                id: row.key,
                label: `${row.type} · ${row.color}`,
                value: row.availableKg,
              })),
            )}
          />
        </ReportSection>
        <ReportSection title="Manufactured vs purchased">
          <ReportDonut
            slices={withPalette([
              { id: "mfg", label: "Manufactured", value: data.manufacturedTotal },
              { id: "buy", label: "Purchased", value: data.purchasedTotal },
            ])}
            centerLabel="Available"
            centerValue={`${formatKg(data.totalAvailable)} KG`}
          />
        </ReportSection>
      </div>
      <ReportSection title="Stock by type">
        <DataTable
          columns={[
            { id: "type", header: "Dana type", cell: (r) => r.type },
            { id: "color", header: "Color", cell: (r) => r.color },
            { id: "mfg", header: "Manufactured", align: "right", cell: (r) => formatKg(r.manufacturedKg) },
            { id: "buy", header: "Purchased", align: "right", cell: (r) => formatKg(r.purchasedKg) },
            { id: "avail", header: "Available", align: "right", cell: (r) => formatKg(r.availableKg) },
          ]}
          rows={data.typeRows}
          rowKey={(r) => r.key}
          loading={!ready}
          emptyTitle="No Dana stock"
        />
      </ReportSection>
      <ReportSection title="Movement history">
        <DataTable
          columns={[
            { id: "at", header: "When", cell: (r) => r.at.slice(0, 16).replace("T", " ") },
            { id: "type", header: "Type", cell: (r) => r.type },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.qtyKg) },
            { id: "ref", header: "Reference", cell: (r) => `${r.referenceType} · ${r.referenceId}` },
            { id: "note", header: "Note", cell: (r) => r.note || "—" },
          ]}
          rows={movements.slice(0, 50)}
          rowKey={(r) => r.id}
          emptyTitle="No movements in range"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function WasteReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => wasteReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "production-scrap-report",
    title: "Production Scrap / Waste Report",
    headers: ["Date", "Source", "Category", "Hall", "Machine", "KG"],
    rows: data.rows.map((row) => [row.date, row.source, row.category, row.hall, row.machine, formatKg(row.kg)]),
    totalRow: ["", "", "", "", "Total", formatKg(data.totalKg)],
  }), [data]);

  return (
    <ReportShell
      title="Production Scrap Report"
      description="Scrap recorded on Dana and bag production batches."
      range={range}
      onRangeChange={setRange}
      limitedNote={data.note}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Total scrap" value={`${formatKg(data.totalKg)} KG`} />
          <SummaryCard label="Dana scrap" value={`${formatKg(data.danaKg)} KG`} tone="warning" />
          <SummaryCard label="Bag waste" value={`${formatKg(data.bagKg)} KG`} tone="blue" />
        </>
      }
    >
      <ReportSection title="Scrap by source">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "source", header: "Source", cell: (r) => r.source },
            { id: "category", header: "Category", cell: (r) => r.category },
            { id: "hall", header: "Hall", cell: (r) => r.hall },
            { id: "machine", header: "Machine", cell: (r) => r.machine },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.kg) },
          ]}
          rows={data.rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No production scrap"
          emptyDescription="Posted Dana scrap lines and bag waste KG appear here. Waste stock is not included in this report."
        />
      </ReportSection>
    </ReportShell>
  );
}

export function BagProductionReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => bagProductionReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "bag-production-report",
    title: "Bag Production Report",
    headers: ["Date", "Batch", "Product", "Hall", "Machine", "Dana KG", "Finished KG", "Waste KG", "Unaccounted KG"],
    rows: data.batches.map((batch) => [
      batch.date,
      batch.number,
      state.bagProducts.find((p) => p.id === batch.productId)?.name ?? batch.productId,
      state.halls.find((h) => h.id === batch.hallId)?.name ?? batch.hallId,
      state.machines.find((m) => m.id === batch.machineId)?.name ?? batch.machineId,
      formatKg(batch.totalDanaKg),
      formatKg(batch.finishedKg),
      formatKg(batch.wasteKg),
      formatKg(batch.unaccountedKg),
    ]),
    totalRow: [
      "",
      "Totals",
      "",
      "",
      "",
      formatKg(data.totals.danaKg),
      formatKg(data.totals.finishedKg),
      formatKg(data.totals.wasteKg),
      formatKg(data.totals.unaccountedKg),
    ],
  }), [data, state]);

  return (
    <ReportShell
      title="Bag Production Report"
      description="Posted bag batches by product, hall and machine."
      range={range}
      onRangeChange={setRange}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Finished" value={`${formatKg(data.totals.finishedKg)} KG`} tone="emerald" />
          <SummaryCard label="Dana used" value={`${formatKg(data.totals.danaKg)} KG`} />
          <SummaryCard label="Waste" value={`${formatKg(data.totals.wasteKg)} KG`} tone="warning" />
          <SummaryCard label="Unaccounted" value={`${formatKg(data.totals.unaccountedKg)} KG`} tone="blue" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="Product-wise">
          <ReportBars
            rows={withPalette(
              data.productRows.map((row) => ({ id: row.id, label: row.name, value: row.finishedKg })),
            )}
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
            loading={!ready}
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
    </ReportShell>
  );
}

export function FinishedStockReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => finishedStockReport(state), [state]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "finished-stock-report",
    title: "Finished Bag Stock Report",
    headers: ["Product", "Produced KG", "Sold KG", "Adjustments KG", "Closing KG"],
    rows: data.rows.map((row) => [
      row.product,
      formatKg(row.producedKg),
      formatKg(row.soldKg),
      formatKg(row.adjustedKg),
      formatKg(row.closingKg),
    ]),
    totalRow: ["Totals", formatKg(data.totalProduced), formatKg(data.totalSold), "", formatKg(data.totalAvailable)],
  }), [data]);

  return (
    <ReportShell
      title="Finished Bag Stock Report"
      description="Product-wise finished goods balances from production and sales movements."
      range={range}
      onRangeChange={setRange}
      showDateRange={false}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Available" value={`${formatKg(data.totalAvailable)} KG`} />
          <SummaryCard label="Produced" value={`${formatKg(data.totalProduced)} KG`} tone="emerald" />
          <SummaryCard label="Sold / issued" value={`${formatKg(data.totalSold)} KG`} tone="blue" />
        </>
      }
    >
      <ReportSection title="Product closing balance">
        <DataTable
          columns={[
            { id: "product", header: "Product", cell: (r) => r.product },
            { id: "produced", header: "Production in", align: "right", cell: (r) => formatKg(r.producedKg) },
            { id: "sold", header: "Sales / issues", align: "right", cell: (r) => formatKg(r.soldKg) },
            { id: "adj", header: "Adjustments", align: "right", cell: (r) => formatKg(r.adjustedKg) },
            { id: "close", header: "Closing KG", align: "right", cell: (r) => formatKg(r.closingKg) },
          ]}
          rows={data.rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No finished stock"
        />
      </ReportSection>
      <p className="text-xs text-brand-muted">Date filter is not applied to current closing balances. Movement history lives on Finished Stock.</p>
    </ReportShell>
  );
}

export function KhataReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rowsAll = useMemo(
    () => khataReport(state, range).filter((row) => matchesQuery(`${row.name} ${row.roles}`, query)),
    [state, range, query],
  );
  const rows = pageSlice(rowsAll, page, PAGE_SIZE);

  const khataExportRows = (list: typeof rowsAll) =>
    list.map((row) => [row.name, row.roles, formatRs(row.payable), formatRs(row.receivable), formatRs(row.balance)]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "khata-report",
    title: "Customer & Supplier Khata Report",
    headers: ["Person", "Roles", "Payable (PKR)", "Receivable (PKR)", "Net (PKR)"],
    rows: khataExportRows(rowsAll),
  }), [rowsAll]);

  const customerKhata = useMemo(
    () => rowsAll.filter((row) => /customer/i.test(row.roles) || row.receivable !== 0),
    [rowsAll],
  );
  const supplierKhata = useMemo(
    () => rowsAll.filter((row) => /supplier/i.test(row.roles) || row.payable !== 0),
    [rowsAll],
  );

  const extraExports = useMemo(
    () => [
      {
        label: "Customers",
        payload: {
          fileName: "customer-khata-report",
          title: "Customer Khata Report",
          headers: ["Customer", "Roles", "Receivable (PKR)", "Payable (PKR)", "Net (PKR)"],
          rows: khataExportRows(customerKhata),
        } satisfies ReportExportPayload,
      },
      {
        label: "Suppliers",
        payload: {
          fileName: "supplier-khata-report",
          title: "Supplier Khata Report",
          headers: ["Supplier", "Roles", "Payable (PKR)", "Receivable (PKR)", "Net (PKR)"],
          rows: khataExportRows(supplierKhata),
        } satisfies ReportExportPayload,
      },
    ],
    [customerKhata, supplierKhata],
  );

  return (
    <ReportShell
      title="Customer & Supplier Khata Report"
      description="Person-wise ledger balances and period activity."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      exportPayload={exportPayload}
      extraExports={extraExports}
      filters={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search person" />}
      summaries={
        <>
          <SummaryCard
            label="Payables"
            value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.payable, 0), 0))}
            tone="warning"
          />
          <SummaryCard
            label="Receivables"
            value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.receivable, 0), 0))}
            tone="emerald"
          />
          <SummaryCard label="Parties" value={String(rowsAll.length)} />
        </>
      }
    >
      <ReportSection title="Person balances">
        <DataTable
          columns={[
            { id: "name", header: "Person", cell: (r) => r.name },
            { id: "roles", header: "Roles", cell: (r) => r.roles || "—" },
            { id: "pay", header: "Payable", align: "right", cell: (r) => formatRs(r.payable) },
            { id: "rec", header: "Receivable", align: "right", cell: (r) => formatRs(r.receivable) },
            { id: "bal", header: "Net balance", align: "right", cell: (r) => formatRs(r.balance) },
            { id: "ppay", header: "Period payables", align: "right", cell: (r) => formatRs(r.periodPayable) },
            { id: "prec", header: "Period receipts", align: "right", cell: (r) => formatRs(r.periodReceipts) },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No Khata activity"
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={rowsAll.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function PayrollReportPanel() {
  const { state, ready, personById } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => payrollReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => {
    const headers = ["Section", "Date", "Reference", "Worker", "KG", "Rate", "Gross", "Advance", "Paid", "Outstanding", "Status"];
    const thekaRows = data.theka.map((row) => [
      "Theka",
      row.date,
      row.number,
      personById(row.personId)?.name ?? row.personId,
      formatKg(row.productionKg),
      formatRs(row.ratePerKg),
      formatRs(row.earningAmount),
      "",
      "",
      "",
      row.approvalStatus,
    ]);
    const payrollRows = data.payrolls.map((row) => [
      "Payroll",
      row.periodStart,
      row.number,
      personById(row.personId)?.name ?? row.personId,
      "",
      "",
      formatRs(row.grossEarning),
      formatRs(row.advanceAmount),
      formatRs(row.paidAmount),
      formatRs(row.outstandingAmount),
      row.status,
    ]);
    return {
      fileName: "payroll-report",
      title: "Payroll Report",
      headers,
      rows: [...thekaRows, ...payrollRows],
    };
  }, [data, personById]);

  return (
    <ReportShell
      title="Payroll Reports"
      description="Theka earnings and payroll payments with outstanding wages."
      range={range}
      onRangeChange={setRange}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Theka earning" value={formatRs(data.thekaEarning)} />
          <SummaryCard label="Open approved" value={formatRs(data.approvedOpen)} tone="warning" />
          <SummaryCard label="Payroll paid" value={formatRs(data.payrollPaid)} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(data.payrollOutstanding)} tone="blue" />
        </>
      }
    >
      <ReportSection title="Theka entries">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Theka", cell: (r) => r.number },
            { id: "worker", header: "Worker", cell: (r) => personById(r.personId)?.name ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.productionKg) },
            { id: "rate", header: "Rate", align: "right", cell: (r) => formatRs(r.ratePerKg) },
            { id: "earn", header: "Earning", align: "right", cell: (r) => formatRs(r.earningAmount) },
            { id: "status", header: "Status", cell: (r) => r.approvalStatus },
          ]}
          rows={data.theka}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No Theka in range"
        />
      </ReportSection>
      <ReportSection title="Payroll documents">
        <DataTable
          columns={[
            { id: "number", header: "Payroll", cell: (r) => r.number },
            { id: "worker", header: "Worker", cell: (r) => personById(r.personId)?.name ?? "—" },
            { id: "period", header: "Period", cell: (r) => `${r.periodType} · ${r.periodStart} → ${r.periodEnd}` },
            { id: "gross", header: "Gross", align: "right", cell: (r) => formatRs(r.grossEarning) },
            { id: "adv", header: "Advance", align: "right", cell: (r) => formatRs(r.advanceAmount) },
            { id: "paid", header: "Paid", align: "right", cell: (r) => formatRs(r.paidAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (r) => formatRs(r.outstandingAmount) },
            { id: "status", header: "Status", cell: (r) => r.status },
          ]}
          rows={data.payrolls}
          rowKey={(r) => r.id}
          emptyTitle="No payroll documents"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function ExpenseReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => expenseReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "expense-report",
    title: "Expense Report",
    headers: ["Date", "Reference", "Category", "Hall", "Amount (PKR)", "Method"],
    rows: data.expenses.map((row) => [
      row.date,
      row.number,
      state.expenseCategories.find((c) => c.id === row.categoryId)?.name ?? row.categoryId,
      state.halls.find((h) => h.id === row.hallId)?.name ?? row.hallId,
      formatRs(row.amount),
      row.paymentMethod,
    ]),
    totalRow: ["", "", "", "Total", formatRs(data.total), ""],
  }), [data]);

  return (
    <ReportShell
      title="Expense Report"
      description="Posted expenses by category and hall allocation."
      range={range}
      onRangeChange={setRange}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Total expenses" value={formatRs(data.total)} />
          <SummaryCard label="Entries" value={String(data.expenses.length)} />
          <SummaryCard label="Categories" value={String(data.categoryRows.length)} tone="blue" />
          <SummaryCard label="Halls used" value={String(data.hallRows.length)} tone="emerald" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="By category">
          <ReportBars
            unit="PKR"
            rows={withPalette(
              data.categoryRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })),
            )}
          />
        </ReportSection>
        <ReportSection title="By hall">
          <ReportDonut
            unit="PKR"
            slices={withPalette(
              data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })),
            )}
            centerLabel="Expenses"
            centerValue={formatRs(data.total)}
          />
        </ReportSection>
      </div>
      <ReportSection title="Expense list">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Ref", cell: (r) => r.number },
            {
              id: "cat",
              header: "Category",
              cell: (r) => state.expenseCategories.find((c) => c.id === r.categoryId)?.name ?? r.categoryId,
            },
            {
              id: "hall",
              header: "Hall",
              cell: (r) => (r.hallId === "hall_general" ? "General" : state.halls.find((h) => h.id === r.hallId)?.name ?? r.hallId),
            },
            { id: "amount", header: "Amount", align: "right", cell: (r) => formatRs(r.amount) },
            { id: "method", header: "Method", cell: (r) => r.paymentMethod },
            { id: "desc", header: "Description", cell: (r) => r.description || "—" },
          ]}
          rows={data.expenses}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No posted expenses"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function FinancialReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const data = useMemo(() => financialOverview(state, range), [state, range]);
  const sales = useMemo(() => salesReport(state, range), [state, range]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "financial-overview-report",
    title: "Financial Overview Report",
    headers: ["Metric", "Value (PKR)"],
    rows: [
      ["Supplier payables", formatRs(data.supplierPayables)],
      ["Customer receivables", formatRs(data.customerReceivables)],
      ["Sales total (period)", formatRs(data.salesTotal)],
      ["Purchases total (period)", formatRs(data.purchaseTotal)],
      ["Expenses (period)", formatRs(data.expenseTotal)],
      ["Payroll paid (period)", formatRs(data.payrollPaid)],
      ["Payroll outstanding", formatRs(data.payrollOutstanding)],
    ],
  }), [data]);

  return (
    <ReportShell
      title="Financial Overview Report"
      description="Operational money totals from posted documents. Not a profit statement."
      range={range}
      onRangeChange={setRange}
      limitedNote={data.note}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Supplier payables" value={formatRs(data.supplierPayables)} tone="warning" />
          <SummaryCard label="Customer receivables" value={formatRs(data.customerReceivables)} tone="emerald" />
          <SummaryCard label="Sales total" value={formatRs(data.salesTotal)} />
          <SummaryCard label="Purchases total" value={formatRs(data.purchaseTotal)} tone="blue" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="Money overview">
          <ReportBars
            unit="PKR"
            rows={withPalette([
              { id: "sales", label: "Sales", value: data.salesTotal },
              { id: "purchases", label: "Purchases", value: data.purchaseTotal },
              { id: "expenses", label: "Expenses", value: data.expenseTotal },
              { id: "payroll", label: "Payroll paid", value: data.payrollPaid },
              { id: "payments", label: "Payment docs", value: data.paymentTotal },
            ])}
          />
        </ReportSection>
        <ReportSection title="Balances & counts">
          <ul className="space-y-2 text-sm text-brand-text">
            <li className="flex justify-between gap-3"><span>Payroll outstanding</span><span className="font-semibold tabular-nums">{formatRs(data.payrollOutstanding)}</span></li>
            <li className="flex justify-between gap-3"><span>Expenses (period)</span><span className="font-semibold tabular-nums">{formatRs(data.expenseTotal)}</span></li>
            <li className="flex justify-between gap-3"><span>Sales invoices</span><span className="font-semibold tabular-nums">{data.salesCount}</span></li>
            <li className="flex justify-between gap-3"><span>Purchase documents</span><span className="font-semibold tabular-nums">{data.purchaseCount}</span></li>
          </ul>
          {!ready ? <p className="mt-3 text-sm text-brand-muted">Loading workspace…</p> : null}
        </ReportSection>
      </div>
      <ReportSection title="Sales detail (period)">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Invoice", cell: (r) => r.number },
            { id: "customer", header: "Customer", cell: (r) => state.people.find((p) => p.id === r.personId)?.name ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.totalKg) },
            { id: "amt", header: "Total", align: "right", cell: (r) => formatRs(r.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (r) => formatRs(r.outstandingAmount) },
          ]}
          rows={sales.invoices}
          rowKey={(r) => r.id}
          emptyTitle="No posted sales in range"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function DanaPurchaseReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => danaPurchaseReport(state, range), [state, range]);
  const rows = pageSlice(data.purchases, page, PAGE_SIZE);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "dana-purchase-report",
    title: "Dana Purchase Report",
    headers: ["Date", "Purchase", "Supplier", "KG", "Amount (PKR)", "Paid (PKR)", "Outstanding (PKR)"],
    rows: data.purchases.map((row) => [
      row.date,
      row.number,
      state.people.find((p) => p.id === row.personId)?.name ?? "—",
      formatKg(row.totalKg),
      formatRs(row.totalAmount),
      formatRs(row.paidAmount),
      formatRs(row.outstandingAmount),
    ]),
    totalRow: ["", "", "Totals", formatKg(data.totalKg), formatRs(data.totalAmount), "", formatRs(data.totalOutstanding)],
  }), [data, state.people]);

  return (
    <ReportShell
      title="Dana Purchase Report"
      description="Posted Dana purchases with supplier, KG and payment status."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Purchases" value={String(data.purchases.length)} />
          <SummaryCard label="Total KG" value={`${formatKg(data.totalKg)} KG`} />
          <SummaryCard label="Amount" value={formatRs(data.totalAmount)} tone="blue" />
          <SummaryCard label="Outstanding" value={formatRs(data.totalOutstanding)} tone="warning" />
        </>
      }
    >
      <ReportSection title="Purchase documents">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Purchase", cell: (r) => r.number },
            { id: "supplier", header: "Supplier", cell: (r) => state.people.find((p) => p.id === r.personId)?.name ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.totalKg) },
            { id: "amount", header: "Amount", align: "right", cell: (r) => formatRs(r.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (r) => formatRs(r.outstandingAmount) },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No Dana purchases in range"
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.purchases.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function SalesReportPanel() {
  const { state, ready } = useFactoryStore();
  const [range, setRange] = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => salesReport(state, range), [state, range]);
  const rows = pageSlice(data.invoices, page, PAGE_SIZE);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "sales-report",
    title: "Sales Report",
    headers: ["Date", "Invoice", "Customer", "KG", "Total (PKR)", "Received (PKR)", "Outstanding (PKR)", "Status"],
    rows: data.invoices.map((row) => [
      row.date,
      row.number,
      state.people.find((p) => p.id === row.personId)?.name ?? "—",
      formatKg(row.totalKg),
      formatRs(row.totalAmount),
      formatRs(row.receivedAmount),
      formatRs(row.outstandingAmount),
      row.paymentStatus,
    ]),
    totalRow: [
      "",
      "",
      "Totals",
      formatKg(data.totalKg),
      formatRs(data.totalAmount),
      formatRs(data.totalReceived),
      formatRs(data.totalOutstanding),
      "",
    ],
  }), [data, state.people]);

  return (
    <ReportShell
      title="Sales Report"
      description="Posted sales invoices with quantities and payment balances."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Invoices" value={String(data.invoices.length)} />
          <SummaryCard label="Total KG" value={`${formatKg(data.totalKg)} KG`} />
          <SummaryCard label="Sales" value={formatRs(data.totalAmount)} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(data.totalOutstanding)} tone="warning" />
        </>
      }
    >
      <ReportSection title="Sales invoices">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "number", header: "Invoice", cell: (r) => r.number },
            { id: "customer", header: "Customer", cell: (r) => state.people.find((p) => p.id === r.personId)?.name ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (r) => formatKg(r.totalKg) },
            { id: "total", header: "Total", align: "right", cell: (r) => formatRs(r.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (r) => formatRs(r.outstandingAmount) },
            { id: "status", header: "Payment", cell: (r) => r.paymentStatus },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No posted sales in range"
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.invoices.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function StockReportPanel() {
  const { state, ready } = useFactoryStore();
  const data = useMemo(() => stockReport(state), [state]);

  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "stock-report",
    title: "Stock Report",
    headers: ["Section", "Item", "Available KG"],
    rows: data.rows.map((row) => [row.section, row.name, formatKg(row.availableKg)]),
    totalRow: ["", "Total Dana + Finished", formatKg(data.totalDanaKg + data.totalFinishedKg)],
  }), [data]);

  return (
    <ReportShell
      title="Stock Report"
      description="Current Dana and finished bag availability from workspace stock records."
      range={{ from: "", to: "" }}
      onRangeChange={() => undefined}
      showDateRange={false}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label="Dana available" value={`${formatKg(data.totalDanaKg)} KG`} />
          <SummaryCard label="Finished bags" value={`${formatKg(data.totalFinishedKg)} KG`} tone="emerald" />
          <SummaryCard label="Line items" value={String(data.rows.length)} />
        </>
      }
    >
      <ReportSection title="All stock lines">
        <DataTable
          columns={[
            { id: "section", header: "Section", cell: (r) => r.section },
            { id: "name", header: "Item", cell: (r) => r.name },
            { id: "kg", header: "Available KG", align: "right", cell: (r) => formatKg(r.availableKg) },
          ]}
          rows={data.rows}
          rowKey={(r) => r.id}
          loading={!ready}
          emptyTitle="No stock records"
        />
      </ReportSection>
    </ReportShell>
  );
}
