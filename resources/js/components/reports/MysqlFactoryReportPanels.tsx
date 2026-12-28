import { useMemo, useState } from "react";
import { DataTable, FilterSelect, Pagination, SearchInput, SummaryCard } from "@/components/ui";
import { useServerRange } from "@/reports/useServerRange";
import { formatDisplayDate, formatKg, formatRs } from "@/lib/format";
import { khataNetClass, khataNetLabel } from "@/lib/khataBalance";
import { formatPersonRoles, t } from "@/lib/labels";
import { paymentMethodLabel, stockMoveTypeLabel, translateStockNote } from "@/lib/systemMessages";
import { ReportBars, ReportDonut, withPalette } from "@/reports/charts";
import { matchesQuery, pageSlice } from "@/reports/filters";
import type { ReportExportPayload } from "@/lib/reportDownload";
import {
  aggregateDanaStock,
  aggregateExpenses,
  aggregateFinancial,
  aggregateFinished,
  aggregateKhata,
  aggregatePayroll,
  aggregatePurchases,
  aggregateRawPlastic,
  aggregateSales,
  aggregateStock,
  aggregateSuppliers,
  aggregateWaste,
  type MysqlDanaTypeRow,
  type MysqlExpenseRow,
  type MysqlFinishedRow,
  type MysqlInvoiceRow,
  type MysqlKhataPerson,
  type MysqlMovement,
  type MysqlPayrollRow,
  type MysqlPurchaseRow,
  type MysqlReceipt,
  type MysqlSorting,
  type MysqlWasteRow,
} from "@/reports/mysqlFactory";
import { ReportSection, ReportShell } from "./ReportShell";

const PAGE_SIZE = 10;

function wasteSourceLabel(source: string): string {
  if (source.startsWith("Dana ")) return `${t("dana")} ${source.slice(5)}`;
  if (source.startsWith("Bag ")) return `${t("bags")} ${source.slice(4)}`;
  return source;
}

function wasteCategoryLabel(category: string): string {
  if (category === "Bag production waste") return t("bagProductionWaste");
  if (category === "Scrap") return t("scrap");
  return category;
}

function statusLabel(status: string): string {
  if (status === "paid") return t("paid");
  if (status === "unpaid") return t("unpaid");
  if (status === "partial") return t("partPaid");
  if (status === "posted" || status === "confirmed") return t("confirmed");
  if (status === "cancelled") return t("cancelled");
  if (status === "draft") return t("draft");
  return status;
}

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

function ExtraFilters({
  person,
  category,
  product,
  color,
  extra,
}: {
  person?: boolean;
  category?: boolean;
  product?: boolean;
  color?: boolean;
  extra?: React.ReactNode;
}) {
  const { filters, options, applyFilter } = useRange();
  return (
    <>
      {person && options.people?.length ? (
        <FilterSelect label={t("person")} value={filters.person_id} onChange={(event) => applyFilter("person_id", event.target.value)}>
          <option value="">{t("allPeople")}</option>
          {options.people.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {category && options.categories?.length ? (
        <FilterSelect label={t("category")} value={filters.category_id} onChange={(event) => applyFilter("category_id", event.target.value)}>
          <option value="">{t("allCategories")}</option>
          {options.categories.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {product && options.products?.length ? (
        <FilterSelect label={t("product")} value={filters.product_id} onChange={(event) => applyFilter("product_id", event.target.value)}>
          <option value="">{t("allProducts")}</option>
          {options.products.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {color && options.colors?.length ? (
        <FilterSelect label={t("color")} value={filters.color} onChange={(event) => applyFilter("color", event.target.value)}>
          <option value="">{t("allColors")}</option>
          {options.colors.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {extra}
    </>
  );
}

export function RawPlasticMysqlReportPanel({
  report,
}: {
  report: { receipts: MysqlReceipt[]; sortings: MysqlSorting[]; sortedStockKg: number; unsortedStockKg: number };
}) {
  const { range, setRange } = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => aggregateRawPlastic(report, range), [report, range]);
  const rows = pageSlice(data.receipts, page, PAGE_SIZE);
  const exportPayload = useMemo((): ReportExportPayload => ({
    fileName: "waste-purchase-report",
    title: t("reportRawPlastic"),
    headers: [t("date"), t("receipt"), t("supplier"), t("kg"), t("amount")],
    rows: data.receipts.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount)]),
    totalRow: ["", "", t("totals"), formatKg(data.totalReceivedKg), formatRs(data.totalReceivedAmount)],
  }), [data]);

  return (
    <ReportShell
      title={t("reportRawPlastic")}
      description={t("reportRawPlasticHelp")}
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={exportPayload}
      summaries={
        <>
          <SummaryCard label={t("confirmedKg")} value={`${formatKg(data.totalReceivedKg)} ${t("kg")}`} />
          <SummaryCard label={t("received")} value={formatRs(data.totalReceivedAmount)} tone="blue" />
          <SummaryCard label={t("sorted")} value={`${formatKg(data.sortedStockKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("unsorted")} value={`${formatKg(data.unsortedStockKg)} ${t("kg")}`} tone="warning" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("materialColorPeriod")}>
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
        <ReportSection title={t("stockSplitCurrent")}>
          <ReportDonut
            slices={withPalette([
              { id: "sorted", label: t("sorted"), value: data.sortedStockKg },
              { id: "unsorted", label: t("unsorted"), value: data.unsortedStockKg },
            ])}
            centerLabel={t("stock")}
            centerValue={`${formatKg(data.sortedStockKg + data.unsortedStockKg)} ${t("kg")}`}
          />
        </ReportSection>
      </div>
      <ReportSection title={t("receiptsByDate")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("receipt"), cell: (row) => row.number },
            { id: "supplier", header: t("supplier"), cell: (row) => row.personName },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.totalAmount) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noPlasticReceipts")}
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.receipts.length} onPageChange={setPage} />
      </ReportSection>
      <ReportSection title={t("sortingYield")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("batch"), cell: (row) => row.number },
            { id: "input", header: t("inputKg"), align: "right", cell: (row) => formatKg(row.inputKg) },
            { id: "sorted", header: t("sortedKg"), align: "right", cell: (row) => formatKg(row.sortedKg) },
            { id: "rem", header: t("unsortedRemainderKg"), align: "right", cell: (row) => formatKg(row.remainderKg) },
            { id: "yield", header: t("yieldPercent"), align: "right", cell: (row) => `${row.yieldPct}%` },
          ]}
          rows={data.sortings}
          rowKey={(row) => row.id}
          emptyTitle={t("noSortingBatches")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function SupplierMysqlReportPanel({ report }: { report: { receipts: MysqlReceipt[] } }) {
  const { range, setRange } = useRange();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rowsAll = useMemo(
    () => aggregateSuppliers(report.receipts, range).filter((row) => matchesQuery(row.name, query)),
    [report.receipts, range, query],
  );
  const rows = pageSlice(rowsAll, page, PAGE_SIZE);
  const totalKg = rowsAll.reduce((sum, row) => sum + row.kg, 0);
  const totalAmount = rowsAll.reduce((sum, row) => sum + row.amount, 0);

  return (
    <ReportShell
      title={t("reportSuppliers")}
      description={t("reportSuppliersHelp")}
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      filters={
        <ExtraFilters
          person
          extra={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder={t("search")} />}
        />
      }
      exportPayload={{
        fileName: "supplier-plastic-summary",
        title: t("reportSuppliers"),
        headers: [t("supplier"), t("plasticReceipts"), t("kg"), t("amount"), t("paid"), t("stillToPay")],
        rows: rowsAll.map((row) => [row.name, String(row.receiptCount), formatKg(row.kg), formatRs(row.amount), formatRs(row.paid), formatRs(row.outstanding)]),
        totalRow: [t("totals"), "", formatKg(totalKg), formatRs(totalAmount), "", ""],
      }}
      summaries={
        <>
          <SummaryCard label={t("suppliers")} value={String(rowsAll.length)} />
          <SummaryCard label={t("confirmedKg")} value={`${formatKg(totalKg)} ${t("kg")}`} />
          <SummaryCard label={t("amount")} value={formatRs(totalAmount)} tone="blue" />
        </>
      }
    >
      <ReportSection title={t("supplierTotals")}>
        <div className="mb-4">
          <ReportBars rows={withPalette(rowsAll.slice(0, 8).map((row) => ({ id: row.personId, label: row.name, value: row.kg })))} />
        </div>
        <DataTable
          columns={[
            { id: "name", header: t("supplier"), cell: (row) => row.name },
            { id: "count", header: t("plasticReceipts"), align: "right", cell: (row) => String(row.receiptCount) },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.kg) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: t("paid"), align: "right", cell: (row) => formatRs(row.paid) },
            { id: "out", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.outstanding) },
          ]}
          rows={rows}
          rowKey={(row) => row.personId}
          emptyTitle={t("noSupplierActivity")}
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={rowsAll.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function DanaStockMysqlReportPanel({
  report,
}: {
  report: { typeRows: MysqlDanaTypeRow[]; movements: MysqlMovement[]; bagConsumptionKg: number };
}) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregateDanaStock(report), [report]);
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

  return (
    <ReportShell
      title={t("reportDanaStock")}
      description={t("reportDanaStockHelp")}
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters color />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "dana-stock-report",
        title: t("reportDanaStock"),
        headers: [t("danaType"), t("color"), t("manufactured"), t("purchased"), t("availableKgShort")],
        rows: data.typeRows.map((row) => [row.type, row.color, formatKg(row.manufacturedKg), formatKg(row.purchasedKg), formatKg(row.availableKg)]),
        totalRow: ["", t("total"), formatKg(data.manufacturedTotal), formatKg(data.purchasedTotal), formatKg(data.totalAvailable)],
      }}
      summaries={
        <>
          <SummaryCard label={t("available")} value={`${formatKg(data.totalAvailable)} ${t("kg")}`} />
          <SummaryCard label={t("manufactured")} value={`${formatKg(data.manufacturedTotal)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("purchased")} value={`${formatKg(data.purchasedTotal)} ${t("kg")}`} tone="blue" />
          <SummaryCard label={t("danaConsumed")} value={`${formatKg(data.bagConsumptionKg)} ${t("kg")}`} tone="warning" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("byTypeColor")}>
          <ReportBars
            rows={withPalette(data.typeRows.slice(0, 8).map((row) => ({ id: row.key, label: `${row.type} · ${row.color}`, value: row.availableKg })))}
          />
        </ReportSection>
        <ReportSection title={t("sourceSplit")}>
          <ReportDonut
            slices={withPalette([
              { id: "man", label: t("manufactured"), value: data.manufacturedTotal },
              { id: "buy", label: t("purchased"), value: data.purchasedTotal },
            ])}
            centerLabel={t("danaType")}
            centerValue={`${formatKg(data.totalAvailable)} ${t("kg")}`}
          />
        </ReportSection>
      </div>
      <ReportSection title={t("movementHistory")}>
        <DataTable
          columns={[
            { id: "at", header: t("when"), cell: (row) => formatDisplayDate(row.at) },
            { id: "type", header: t("type"), cell: (row) => stockMoveTypeLabel(row.type) },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.qtyKg) },
            { id: "note", header: t("note"), cell: (row) => (row.note ? translateStockNote(row.note) : "—") },
          ]}
          rows={movements.slice(0, 50)}
          rowKey={(row) => row.id}
          emptyTitle={t("noDanaMovements")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function WasteMysqlReportPanel({ report }: { report: { rows: MysqlWasteRow[]; note: string } }) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregateWaste(report.rows, range), [report.rows, range]);

  return (
    <ReportShell
      title={t("reportWaste")}
      description={t("reportWasteHelp")}
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      limitedNote={t("wasteStockNotIncluded")}
      exportPayload={{
        fileName: "production-scrap-report",
        title: t("reportWaste"),
        headers: [t("date"), t("source"), t("category"), t("hall"), t("machine"), t("kg")],
        rows: data.rows.map((row) => [row.date, wasteSourceLabel(row.source), wasteCategoryLabel(row.category), row.hall, row.machine, formatKg(row.kg)]),
        totalRow: ["", t("totals"), "", "", "", formatKg(data.totalKg)],
      }}
      summaries={
        <>
          <SummaryCard label={t("scrap")} value={`${formatKg(data.totalKg)} ${t("kg")}`} />
          <SummaryCard label={t("scrapKg")} value={`${formatKg(data.danaKg)} ${t("kg")}`} tone="warning" />
          <SummaryCard label={t("waste")} value={`${formatKg(data.bagKg)} ${t("kg")}`} tone="blue" />
        </>
      }
    >
      <ReportSection title={t("scrapRows")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "source", header: t("source"), cell: (row) => wasteSourceLabel(row.source) },
            { id: "category", header: t("category"), cell: (row) => wasteCategoryLabel(row.category) },
            { id: "hall", header: t("hall"), cell: (row) => row.hall },
            { id: "machine", header: t("machine"), cell: (row) => row.machine },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.kg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noProductionScrap")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function FinishedStockMysqlReportPanel({ report }: { report: { rows: MysqlFinishedRow[] } }) {
  const data = useMemo(() => aggregateFinished(report.rows), [report.rows]);

  return (
    <ReportShell
      title={t("reportFinishedStock")}
      description={t("reportFinishedStockHelp")}
      range={{ from: "", to: "" }}
      onRangeChange={() => undefined}
      showDateRange={false}
      filters={<ExtraFilters product />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "finished-stock-report",
        title: t("reportFinishedStock"),
        headers: [t("product"), t("producedKg"), t("soldKg"), t("adjustedKg"), t("availableKgShort")],
        rows: data.rows.map((row) => [row.product, formatKg(row.producedKg), formatKg(row.soldKg), formatKg(row.adjustedKg), formatKg(row.closingKg)]),
        totalRow: [t("totals"), formatKg(data.totalProduced), formatKg(data.totalSold), "", formatKg(data.totalAvailable)],
      }}
      summaries={
        <>
          <SummaryCard label={t("available")} value={`${formatKg(data.totalAvailable)} ${t("kg")}`} />
          <SummaryCard label={t("produced")} value={`${formatKg(data.totalProduced)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("sold")} value={`${formatKg(data.totalSold)} ${t("kg")}`} tone="blue" />
        </>
      }
    >
      <ReportSection title={t("productClosingBalance")}>
        <DataTable
          columns={[
            { id: "product", header: t("product"), cell: (row) => row.product },
            { id: "produced", header: t("producedKg"), align: "right", cell: (row) => formatKg(row.producedKg) },
            { id: "sold", header: t("soldKg"), align: "right", cell: (row) => formatKg(row.soldKg) },
            { id: "adj", header: t("adjustedKg"), align: "right", cell: (row) => formatKg(row.adjustedKg) },
            { id: "close", header: t("availableKgShort"), align: "right", cell: (row) => formatKg(row.closingKg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noFinishedStock")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function KhataMysqlReportPanel({ report }: { report: { people: MysqlKhataPerson[] } }) {
  const { range, setRange } = useRange();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rowsAll = useMemo(
    () => aggregateKhata(report.people, range).filter((row) => matchesQuery(`${row.name} ${row.roles} ${formatPersonRoles(row.roles)}`, query)),
    [report.people, range, query],
  );
  const rows = pageSlice(rowsAll, page, PAGE_SIZE);
  const exportRows = (list: typeof rowsAll) =>
    list.map((row) => [row.name, formatPersonRoles(row.roles), formatRs(row.payable), formatRs(row.receivable), khataNetLabel(row.receivable, row.payable)]);

  return (
    <ReportShell
      title={t("reportKhata")}
      description={t("reportKhataHelp")}
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      filters={
        <ExtraFilters
          person
          extra={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder={t("searchByName")} />}
        />
      }
      exportPayload={{
        fileName: "khata-report",
        title: t("reportKhata"),
        headers: [t("person"), t("role"), t("youWillPay"), t("youWillReceive"), t("netBalance")],
        rows: exportRows(rowsAll),
      }}
      extraExports={[
        {
          label: t("customers"),
          payload: {
            fileName: "customer-khata-report",
            title: t("customerAccount"),
            headers: [t("customer"), t("role"), t("youWillPay"), t("youWillReceive"), t("netBalance")],
            rows: exportRows(rowsAll.filter((row) => /customer/i.test(row.roles) || row.receivable !== 0)),
          },
        },
        {
          label: t("suppliers"),
          payload: {
            fileName: "supplier-khata-report",
            title: t("supplierAccount"),
            headers: [t("supplier"), t("role"), t("youWillPay"), t("youWillReceive"), t("netBalance")],
            rows: exportRows(rowsAll.filter((row) => /supplier/i.test(row.roles) || row.payable !== 0)),
          },
        },
      ]}
      summaries={
        <>
          <SummaryCard label={t("youWillPay")} value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.payable, 0), 0))} tone="danger" />
          <SummaryCard label={t("youWillReceive")} value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.receivable, 0), 0))} tone="emerald" />
          <SummaryCard label={t("people")} value={String(rowsAll.length)} />
        </>
      }
    >
      <ReportSection title={t("personBalances")}>
        <DataTable
          columns={[
            { id: "name", header: t("person"), cell: (row) => row.name },
            { id: "roles", header: t("role"), cell: (row) => formatPersonRoles(row.roles) },
            { id: "pay", header: t("youWillPay"), align: "right", cell: (row) => formatRs(row.payable) },
            { id: "rec", header: t("youWillReceive"), align: "right", cell: (row) => formatRs(row.receivable) },
            { id: "bal", header: t("netBalance"), align: "right", cell: (row) => (
              <span className={khataNetClass(row.receivable, row.payable)}>{khataNetLabel(row.receivable, row.payable)}</span>
            ) },
            { id: "ppay", header: t("periodPayables"), align: "right", cell: (row) => formatRs(row.periodPayable) },
            { id: "prec", header: t("periodReceipts"), align: "right", cell: (row) => formatRs(row.periodReceipts) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noKhataActivity")}
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={rowsAll.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function PayrollMysqlReportPanel({ report }: { report: { payrolls: MysqlPayrollRow[] } }) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregatePayroll(report.payrolls, range), [report.payrolls, range]);

  return (
    <ReportShell
      title={t("reportPayroll")}
      description={t("reportPayrollHelp")}
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "payroll-report",
        title: t("reportPayroll"),
        headers: [t("date"), t("payroll"), t("worker"), t("amount"), t("paid"), t("stillToPay"), t("status")],
        rows: data.payrolls.map((row) => [row.date, row.number, row.personName, formatRs(row.amount), formatRs(row.paidAmount), formatRs(row.outstandingAmount), statusLabel(row.status)]),
      }}
      summaries={
        <>
          <SummaryCard label={t("payroll")} value={formatRs(data.payrollGross)} />
          <SummaryCard label={t("payrollPaid")} value={formatRs(data.payrollPaid)} tone="emerald" />
          <SummaryCard label={t("stillToPay")} value={formatRs(data.payrollOutstanding)} tone="blue" />
        </>
      }
    >
      <ReportSection title={t("payroll")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("payroll"), cell: (row) => row.number },
            { id: "worker", header: t("worker"), cell: (row) => row.personName },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: t("paid"), align: "right", cell: (row) => formatRs(row.paidAmount) },
            { id: "out", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.outstandingAmount) },
            { id: "status", header: t("status"), cell: (row) => statusLabel(row.status) },
          ]}
          rows={data.payrolls}
          rowKey={(row) => row.id}
          emptyTitle={t("noPayroll")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function ExpenseMysqlReportPanel({ report }: { report: { expenses: MysqlExpenseRow[] } }) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregateExpenses(report.expenses, range), [report.expenses, range]);

  return (
    <ReportShell
      title={t("reportExpenses")}
      description={t("reportExpensesHelp")}
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters person category />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "expense-report",
        title: t("reportExpenses"),
        headers: [t("date"), t("reference"), t("category"), t("payee"), t("hall"), t("amount"), t("paid"), t("stillToPay"), t("status"), t("method")],
        rows: data.expenses.map((row) => [
          row.date,
          row.number,
          row.categoryName,
          row.personName || "—",
          row.hallName,
          formatRs(row.amount),
          formatRs(row.paidAmount ?? 0),
          formatRs(row.remainingAmount ?? Math.max(row.amount - (row.paidAmount ?? 0), 0)),
          row.paymentStatus ? statusLabel(row.paymentStatus) : "—",
          paymentMethodLabel(row.paymentMethod),
        ]),
        totalRow: ["", "", "", "", t("total"), formatRs(data.total), formatRs(data.paid), formatRs(data.remaining), "", ""],
      }}
      summaries={
        <>
          <SummaryCard label={t("confirmedTotal")} value={formatRs(data.total)} hint={t("sameAsDashboardExpenses")} />
          <SummaryCard label={t("paid")} value={formatRs(data.paid)} tone="emerald" />
          <SummaryCard label={t("stillToPay")} value={formatRs(data.remaining)} tone="warning" />
          <SummaryCard label={t("records")} value={String(data.expenses.length)} tone="blue" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("byCategory")}>
          <ReportBars unit="PKR" rows={withPalette(data.categoryRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })))} />
        </ReportSection>
        <ReportSection title={t("byHall")}>
          <ReportDonut
            unit="PKR"
            slices={withPalette(data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })))}
            centerLabel={t("expenses")}
            centerValue={formatRs(data.total)}
          />
        </ReportSection>
      </div>
      <ReportSection title={t("expenses")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("reference"), cell: (row) => row.number },
            { id: "cat", header: t("category"), cell: (row) => row.categoryName },
            { id: "person", header: t("payee"), cell: (row) => row.personName || "—" },
            { id: "hall", header: t("hall"), cell: (row) => row.hallName },
            { id: "amount", header: t("total"), align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: t("paid"), align: "right", cell: (row) => formatRs(row.paidAmount ?? 0) },
            { id: "remain", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.remainingAmount ?? Math.max(row.amount - (row.paidAmount ?? 0), 0)) },
            { id: "pay", header: t("payment"), cell: (row) => (row.paymentStatus ? statusLabel(row.paymentStatus) : "—") },
            { id: "method", header: t("method"), cell: (row) => paymentMethodLabel(row.paymentMethod) },
            { id: "desc", header: t("description"), cell: (row) => row.description || "—" },
          ]}
          rows={data.expenses}
          rowKey={(row) => row.id}
          emptyTitle={t("noExpenses")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function FinancialMysqlReportPanel({
  report,
}: {
  report: {
    receipts: MysqlReceipt[];
    purchases: MysqlPurchaseRow[];
    invoices: MysqlInvoiceRow[];
    expenses: MysqlExpenseRow[];
    payrolls: MysqlPayrollRow[];
    payments: { id: number; date: string; amount: number }[];
    people: MysqlKhataPerson[];
    note: string;
  };
}) {
  const { range, setRange } = useRange();
  const data = useMemo(() => aggregateFinancial(report, range), [report, range]);

  return (
    <ReportShell
      title={t("reportFinancial")}
      description={t("reportFinancialHelp")}
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      limitedNote={t("operationalMoneyNote")}
      exportPayload={{
        fileName: "financial-overview-report",
        title: t("reportFinancial"),
        headers: [t("item"), t("value")],
        rows: [
          [t("youWillPay"), formatRs(data.supplierPayables)],
          [t("youWillReceive"), formatRs(data.customerReceivables)],
          [t("totalSales"), formatRs(data.salesTotal)],
          [t("purchases"), formatRs(data.purchaseTotal)],
          [t("expenses"), formatRs(data.expenseTotal)],
          [t("payrollPaid"), formatRs(data.payrollPaid)],
          [t("stillToPay"), formatRs(data.payrollOutstanding)],
        ],
      }}
      summaries={
        <>
          <SummaryCard label={t("youWillPay")} value={formatRs(data.supplierPayables)} tone="warning" />
          <SummaryCard label={t("youWillReceive")} value={formatRs(data.customerReceivables)} tone="emerald" />
          <SummaryCard label={t("totalSales")} value={formatRs(data.salesTotal)} />
          <SummaryCard label={t("purchases")} value={formatRs(data.purchaseTotal)} tone="blue" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title={t("moneyOverview")}>
          <ReportBars
            unit="PKR"
            rows={withPalette([
              { id: "sales", label: t("sales"), value: data.salesTotal },
              { id: "purchases", label: t("purchases"), value: data.purchaseTotal },
              { id: "expenses", label: t("expenses"), value: data.expenseTotal },
              { id: "payroll", label: t("payrollPaid"), value: data.payrollPaid },
              { id: "payments", label: t("payments"), value: data.paymentTotal },
            ])}
          />
        </ReportSection>
        <ReportSection title={t("balancesAndCounts")}>
          <ul className="space-y-2 text-sm text-brand-text">
            <li className="flex justify-between gap-3"><span>{t("stillToPay")}</span><span className="font-semibold tabular-nums">{formatRs(data.payrollOutstanding)}</span></li>
            <li className="flex justify-between gap-3"><span>{t("expenses")}</span><span className="font-semibold tabular-nums">{formatRs(data.expenseTotal)}</span></li>
            <li className="flex justify-between gap-3"><span>{t("salesInvoices")}</span><span className="font-semibold tabular-nums">{data.salesCount}</span></li>
            <li className="flex justify-between gap-3"><span>{t("purchases")}</span><span className="font-semibold tabular-nums">{data.purchaseCount}</span></li>
          </ul>
        </ReportSection>
      </div>
      <ReportSection title={t("salesDetailPeriod")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("invoice"), cell: (row) => row.number },
            { id: "customer", header: t("customer"), cell: (row) => row.personName },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amt", header: t("total"), align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: t("stillToReceive"), align: "right", cell: (row) => formatRs(row.outstandingAmount) },
          ]}
          rows={data.invoices}
          rowKey={(row) => row.id}
          emptyTitle={t("noConfirmedSalesRange")}
        />
      </ReportSection>
    </ReportShell>
  );
}

export function DanaPurchaseMysqlReportPanel({ report }: { report: { purchases: MysqlPurchaseRow[] } }) {
  const { range, setRange } = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => aggregatePurchases(report.purchases, range), [report.purchases, range]);
  const rows = pageSlice(data.purchases, page, PAGE_SIZE);

  return (
    <ReportShell
      title={t("reportDanaPurchase")}
      description={t("reportDanaPurchaseHelp")}
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "dana-purchase-report",
        title: t("reportDanaPurchase"),
        headers: [t("date"), t("purchase"), t("supplier"), t("kg"), t("amount"), t("paid"), t("stillToPay")],
        rows: data.purchases.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount), formatRs(row.paidAmount), formatRs(row.outstandingAmount)]),
        totalRow: ["", "", t("totals"), formatKg(data.totalKg), formatRs(data.totalAmount), "", formatRs(data.totalOutstanding)],
      }}
      summaries={
        <>
          <SummaryCard label={t("purchases")} value={String(data.purchases.length)} />
          <SummaryCard label={t("totalKg")} value={`${formatKg(data.totalKg)} ${t("kg")}`} />
          <SummaryCard label={t("amount")} value={formatRs(data.totalAmount)} tone="blue" />
          <SummaryCard label={t("stillToPay")} value={formatRs(data.totalOutstanding)} tone="warning" />
        </>
      }
    >
      <ReportSection title={t("purchases")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("purchase"), cell: (row) => row.number },
            { id: "supplier", header: t("supplier"), cell: (row) => row.personName },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.outstandingAmount) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noDanaPurchases")}
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.purchases.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function SalesMysqlReportPanel({ report }: { report: { invoices: MysqlInvoiceRow[] } }) {
  const { range, setRange } = useRange();
  const [page, setPage] = useState(1);
  const data = useMemo(() => aggregateSales(report.invoices, range), [report.invoices, range]);
  const rows = pageSlice(data.invoices, page, PAGE_SIZE);

  return (
    <ReportShell
      title={t("reportSales")}
      description={t("reportSalesHelp")}
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "sales-report",
        title: t("reportSales"),
        headers: [t("date"), t("invoice"), t("customer"), t("kg"), t("total"), t("received"), t("stillToReceive"), t("status")],
        rows: data.invoices.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount), formatRs(row.receivedAmount), formatRs(row.outstandingAmount), statusLabel(row.paymentStatus)]),
        totalRow: ["", "", t("totals"), formatKg(data.totalKg), formatRs(data.totalAmount), formatRs(data.totalReceived), formatRs(data.totalOutstanding), ""],
      }}
      summaries={
        <>
          <SummaryCard label={t("invoices")} value={String(data.invoices.length)} />
          <SummaryCard label={t("totalKg")} value={`${formatKg(data.totalKg)} ${t("kg")}`} />
          <SummaryCard label={t("sales")} value={formatRs(data.totalAmount)} tone="emerald" />
          <SummaryCard label={t("stillToReceive")} value={formatRs(data.totalOutstanding)} tone="warning" />
        </>
      }
    >
      <ReportSection title={t("salesInvoices")}>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("invoice"), cell: (row) => row.number },
            { id: "customer", header: t("customer"), cell: (row) => row.personName },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "total", header: t("total"), align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: t("stillToReceive"), align: "right", cell: (row) => formatRs(row.outstandingAmount) },
            { id: "status", header: t("payment"), cell: (row) => statusLabel(row.paymentStatus) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noConfirmedSalesRange")}
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.invoices.length} onPageChange={setPage} />
      </ReportSection>
    </ReportShell>
  );
}

export function StockMysqlReportPanel({
  report,
}: {
  report: {
    dana: { typeRows: MysqlDanaTypeRow[]; movements: MysqlMovement[]; bagConsumptionKg: number };
    finished: { rows: MysqlFinishedRow[] };
  };
}) {
  const data = useMemo(() => aggregateStock(report), [report]);

  return (
    <ReportShell
      title={t("reportStock")}
      description={t("reportStockHelp")}
      range={{ from: "", to: "" }}
      onRangeChange={() => undefined}
      showDateRange={false}
      filters={<ExtraFilters product />}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={{
        fileName: "stock-report",
        title: t("reportStock"),
        headers: [t("type"), t("item"), t("availableKgShort")],
        rows: data.rows.map((row) => [row.section === "Finished bags" ? t("finishedBags") : row.section === "Dana" ? t("dana") : row.section, row.name, formatKg(row.availableKg)]),
        totalRow: ["", t("total"), formatKg(data.totalDanaKg + data.totalFinishedKg)],
      }}
      summaries={
        <>
          <SummaryCard label={t("totalDana")} value={`${formatKg(data.totalDanaKg)} ${t("kg")}`} />
          <SummaryCard label={t("finishedBags")} value={`${formatKg(data.totalFinishedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("items")} value={String(data.rows.length)} />
        </>
      }
    >
      <ReportSection title={t("allStockLines")}>
        <DataTable
          columns={[
            { id: "section", header: t("type"), cell: (row) => (row.section === "Finished bags" ? t("finishedBags") : row.section === "Dana" ? t("dana") : row.section) },
            { id: "name", header: t("item"), cell: (row) => row.name },
            { id: "kg", header: t("availableKgShort"), align: "right", cell: (row) => formatKg(row.availableKg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle={t("noRecords")}
        />
      </ReportSection>
    </ReportShell>
  );
}
