import { useMemo, useState } from "react";
import { DataTable, FilterSelect, Pagination, SearchInput, SummaryCard } from "@/components/ui";
import { useServerRange } from "@/reports/useServerRange";
import { formatKg, formatRs } from "@/lib/format";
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
const SOURCE = "Figures come from posted MySQL records.";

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
        <FilterSelect label="Person" value={filters.person_id} onChange={(event) => applyFilter("person_id", event.target.value)}>
          <option value="">All people</option>
          {options.people.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {category && options.categories?.length ? (
        <FilterSelect label="Category" value={filters.category_id} onChange={(event) => applyFilter("category_id", event.target.value)}>
          <option value="">All categories</option>
          {options.categories.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {product && options.products?.length ? (
        <FilterSelect label="Product" value={filters.product_id} onChange={(event) => applyFilter("product_id", event.target.value)}>
          <option value="">All products</option>
          {options.products.map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.name}
            </option>
          ))}
        </FilterSelect>
      ) : null}
      {color && options.colors?.length ? (
        <FilterSelect label="Color" value={filters.color} onChange={(event) => applyFilter("color", event.target.value)}>
          <option value="">All colors</option>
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
    title: "Waste Purchase Report",
    headers: ["Date", "Receipt", "Supplier", "KG", "Amount (PKR)"],
    rows: data.receipts.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount)]),
    totalRow: ["", "", "Totals", formatKg(data.totalReceivedKg), formatRs(data.totalReceivedAmount)],
  }), [data]);

  return (
    <ReportShell
      title="Waste Purchase Report"
      description="Posted plastic/waste receipts, material breakdown, and sorted versus unsorted stock."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={SOURCE}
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
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Receipt", cell: (row) => row.number },
            { id: "supplier", header: "Supplier", cell: (row) => row.personName },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.totalAmount) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle="No posted receipts"
        />
        <Pagination className="mt-3" page={page} pageSize={PAGE_SIZE} total={data.receipts.length} onPageChange={setPage} />
      </ReportSection>
      <ReportSection title="Sorting yield">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Batch", cell: (row) => row.number },
            { id: "input", header: "Input KG", align: "right", cell: (row) => formatKg(row.inputKg) },
            { id: "sorted", header: "Sorted KG", align: "right", cell: (row) => formatKg(row.sortedKg) },
            { id: "rem", header: "Remainder KG", align: "right", cell: (row) => formatKg(row.remainderKg) },
            { id: "yield", header: "Yield %", align: "right", cell: (row) => `${row.yieldPct}%` },
          ]}
          rows={data.sortings}
          rowKey={(row) => row.id}
          emptyTitle="No posted sorting"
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
      title="Supplier-wise Plastic Reports"
      description="Posted plastic receipts grouped by supplier."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      dataReady
      sourceNote={SOURCE}
      filters={
        <ExtraFilters
          person
          extra={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search supplier" />}
        />
      }
      exportPayload={{
        fileName: "supplier-plastic-summary",
        title: "Supplier-wise Waste Purchase Summary",
        headers: ["Supplier", "Receipts", "KG", "Amount (PKR)", "Paid (PKR)", "Outstanding (PKR)"],
        rows: rowsAll.map((row) => [row.name, String(row.receiptCount), formatKg(row.kg), formatRs(row.amount), formatRs(row.paid), formatRs(row.outstanding)]),
        totalRow: ["Totals", "", formatKg(totalKg), formatRs(totalAmount), "", ""],
      }}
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
          <ReportBars rows={withPalette(rowsAll.slice(0, 8).map((row) => ({ id: row.personId, label: row.name, value: row.kg })))} />
        </div>
        <DataTable
          columns={[
            { id: "name", header: "Supplier", cell: (row) => row.name },
            { id: "count", header: "Receipts", align: "right", cell: (row) => String(row.receiptCount) },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.kg) },
            { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paid) },
            { id: "out", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstanding) },
          ]}
          rows={rows}
          rowKey={(row) => row.personId}
          emptyTitle="No supplier activity"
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
      title="Dana Stock Report"
      description="Current Dana availability, source split, and movement history."
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters color />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "dana-stock-report",
        title: "Dana Stock Report",
        headers: ["Dana type", "Color", "Manufactured KG", "Purchased KG", "Available KG"],
        rows: data.typeRows.map((row) => [row.type, row.color, formatKg(row.manufacturedKg), formatKg(row.purchasedKg), formatKg(row.availableKg)]),
        totalRow: ["", "Total", formatKg(data.manufacturedTotal), formatKg(data.purchasedTotal), formatKg(data.totalAvailable)],
      }}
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
            rows={withPalette(data.typeRows.slice(0, 8).map((row) => ({ id: row.key, label: `${row.type} · ${row.color}`, value: row.availableKg })))}
          />
        </ReportSection>
        <ReportSection title="Source split">
          <ReportDonut
            slices={withPalette([
              { id: "man", label: "Manufactured", value: data.manufacturedTotal },
              { id: "buy", label: "Purchased", value: data.purchasedTotal },
            ])}
            centerLabel="Dana"
            centerValue={`${formatKg(data.totalAvailable)} KG`}
          />
        </ReportSection>
      </div>
      <ReportSection title="Recent movements">
        <DataTable
          columns={[
            { id: "at", header: "When", cell: (row) => row.at.slice(0, 10) },
            { id: "type", header: "Type", cell: (row) => row.type },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.qtyKg) },
            { id: "note", header: "Note", cell: (row) => row.note || "—" },
          ]}
          rows={movements.slice(0, 50)}
          rowKey={(row) => row.id}
          emptyTitle="No Dana movements"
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
      title="Production Scrap Report"
      description="Scrap recorded on posted Dana and bag production batches."
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote={SOURCE}
      limitedNote={report.note}
      exportPayload={{
        fileName: "production-scrap-report",
        title: "Production Scrap Report",
        headers: ["Date", "Source", "Category", "Hall", "Machine", "KG"],
        rows: data.rows.map((row) => [row.date, row.source, row.category, row.hall, row.machine, formatKg(row.kg)]),
        totalRow: ["", "Totals", "", "", "", formatKg(data.totalKg)],
      }}
      summaries={
        <>
          <SummaryCard label="Total scrap" value={`${formatKg(data.totalKg)} KG`} />
          <SummaryCard label="Dana scrap" value={`${formatKg(data.danaKg)} KG`} tone="warning" />
          <SummaryCard label="Bag waste" value={`${formatKg(data.bagKg)} KG`} tone="blue" />
        </>
      }
    >
      <ReportSection title="Scrap rows">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "source", header: "Source", cell: (row) => row.source },
            { id: "category", header: "Category", cell: (row) => row.category },
            { id: "hall", header: "Hall", cell: (row) => row.hall },
            { id: "machine", header: "Machine", cell: (row) => row.machine },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.kg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle="No production scrap"
        />
      </ReportSection>
    </ReportShell>
  );
}

export function FinishedStockMysqlReportPanel({ report }: { report: { rows: MysqlFinishedRow[] } }) {
  const data = useMemo(() => aggregateFinished(report.rows), [report.rows]);

  return (
    <ReportShell
      title="Finished Bag Stock Report"
      description="Product-wise finished goods balances from production and sales movements."
      range={{ from: "", to: "" }}
      onRangeChange={() => undefined}
      showDateRange={false}
      filters={<ExtraFilters product />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "finished-stock-report",
        title: "Finished Bag Stock Report",
        headers: ["Product", "Produced KG", "Sold KG", "Adjustments KG", "Closing KG"],
        rows: data.rows.map((row) => [row.product, formatKg(row.producedKg), formatKg(row.soldKg), formatKg(row.adjustedKg), formatKg(row.closingKg)]),
        totalRow: ["Totals", formatKg(data.totalProduced), formatKg(data.totalSold), "", formatKg(data.totalAvailable)],
      }}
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
            { id: "product", header: "Product", cell: (row) => row.product },
            { id: "produced", header: "Production in", align: "right", cell: (row) => formatKg(row.producedKg) },
            { id: "sold", header: "Sales / issues", align: "right", cell: (row) => formatKg(row.soldKg) },
            { id: "adj", header: "Adjustments", align: "right", cell: (row) => formatKg(row.adjustedKg) },
            { id: "close", header: "Closing KG", align: "right", cell: (row) => formatKg(row.closingKg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle="No finished stock"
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
    () => aggregateKhata(report.people, range).filter((row) => matchesQuery(`${row.name} ${row.roles}`, query)),
    [report.people, range, query],
  );
  const rows = pageSlice(rowsAll, page, PAGE_SIZE);
  const exportRows = (list: typeof rowsAll) =>
    list.map((row) => [row.name, row.roles, formatRs(row.payable), formatRs(row.receivable), formatRs(row.balance)]);

  return (
    <ReportShell
      title="Customer & Supplier Khata Report"
      description="Person-wise ledger balances and period activity."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      dataReady
      sourceNote={SOURCE}
      filters={
        <ExtraFilters
          person
          extra={<SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search person" />}
        />
      }
      exportPayload={{
        fileName: "khata-report",
        title: "Customer & Supplier Khata Report",
        headers: ["Person", "Roles", "Supplier payable (PKR)", "Customer receivable (PKR)", "Net (PKR)"],
        rows: exportRows(rowsAll),
      }}
      extraExports={[
        {
          label: "Customers",
          payload: {
            fileName: "customer-khata-report",
            title: "Customer Khata Report",
            headers: ["Customer", "Roles", "Receivable (PKR)", "Payable (PKR)", "Net (PKR)"],
            rows: exportRows(rowsAll.filter((row) => /customer/i.test(row.roles) || row.receivable !== 0)),
          },
        },
        {
          label: "Suppliers",
          payload: {
            fileName: "supplier-khata-report",
            title: "Supplier Khata Report",
            headers: ["Supplier", "Roles", "Payable (PKR)", "Receivable (PKR)", "Net (PKR)"],
            rows: exportRows(rowsAll.filter((row) => /supplier/i.test(row.roles) || row.payable !== 0)),
          },
        },
      ]}
      summaries={
        <>
          <SummaryCard label="Payables" value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.payable, 0), 0))} tone="warning" />
          <SummaryCard label="Receivables" value={formatRs(rowsAll.reduce((sum, row) => sum + Math.max(row.receivable, 0), 0))} tone="emerald" />
          <SummaryCard label="Parties" value={String(rowsAll.length)} />
        </>
      }
    >
      <ReportSection title="Person balances">
        <DataTable
          columns={[
            { id: "name", header: "Person", cell: (row) => row.name },
            { id: "roles", header: "Roles", cell: (row) => row.roles || "—" },
            { id: "pay", header: "Supplier payable", align: "right", cell: (row) => formatRs(row.payable) },
            { id: "rec", header: "Customer receivable", align: "right", cell: (row) => formatRs(row.receivable) },
            { id: "bal", header: "Net", align: "right", cell: (row) => formatRs(row.balance) },
            { id: "ppay", header: "Period payables", align: "right", cell: (row) => formatRs(row.periodPayable) },
            { id: "prec", header: "Period receipts", align: "right", cell: (row) => formatRs(row.periodReceipts) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle="No Khata activity"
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
      title="Payroll Reports"
      description="Posted payroll documents with paid and remaining wages."
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "payroll-report",
        title: "Payroll Report",
        headers: ["Date", "Payroll", "Worker", "Amount", "Paid", "Outstanding", "Status"],
        rows: data.payrolls.map((row) => [row.date, row.number, row.personName, formatRs(row.amount), formatRs(row.paidAmount), formatRs(row.outstandingAmount), row.status]),
      }}
      summaries={
        <>
          <SummaryCard label="Payroll amount" value={formatRs(data.payrollGross)} />
          <SummaryCard label="Payroll paid" value={formatRs(data.payrollPaid)} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(data.payrollOutstanding)} tone="blue" />
        </>
      }
    >
      <ReportSection title="Payroll documents">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Payroll", cell: (row) => row.number },
            { id: "worker", header: "Worker", cell: (row) => row.personName },
            { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paidAmount) },
            { id: "out", header: "Remaining", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
            { id: "status", header: "Status", cell: (row) => row.status },
          ]}
          rows={data.payrolls}
          rowKey={(row) => row.id}
          emptyTitle="No payroll in range"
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
      title="Expense Report"
      description="Posted expenses by category and hall allocation."
      range={range}
      onRangeChange={setRange}
      filters={<ExtraFilters person category />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "expense-report",
        title: "Expense Report",
        headers: ["Date", "Reference", "Category", "Payee", "Hall", "Amount (PKR)", "Paid", "Remaining", "Status", "Method"],
        rows: data.expenses.map((row) => [
          row.date,
          row.number,
          row.categoryName,
          row.personName || "—",
          row.hallName,
          formatRs(row.amount),
          formatRs(row.paidAmount ?? 0),
          formatRs(row.remainingAmount ?? Math.max(row.amount - (row.paidAmount ?? 0), 0)),
          row.paymentStatus || "—",
          row.paymentMethod,
        ]),
        totalRow: ["", "", "", "", "Total", formatRs(data.total), formatRs(data.paid), formatRs(data.remaining), "", ""],
      }}
      summaries={
        <>
          <SummaryCard label="Posted total" value={formatRs(data.total)} hint="Same as dashboard posted expenses" />
          <SummaryCard label="Paid" value={formatRs(data.paid)} tone="emerald" />
          <SummaryCard label="Remaining" value={formatRs(data.remaining)} tone="warning" />
          <SummaryCard label="Entries" value={String(data.expenses.length)} tone="blue" />
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection title="By category">
          <ReportBars unit="PKR" rows={withPalette(data.categoryRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })))} />
        </ReportSection>
        <ReportSection title="By hall">
          <ReportDonut
            unit="PKR"
            slices={withPalette(data.hallRows.map((row) => ({ id: row.id, label: row.name, value: row.amount })))}
            centerLabel="Expenses"
            centerValue={formatRs(data.total)}
          />
        </ReportSection>
      </div>
      <ReportSection title="Expense list">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Ref", cell: (row) => row.number },
            { id: "cat", header: "Category", cell: (row) => row.categoryName },
            { id: "person", header: "Payee", cell: (row) => row.personName || "—" },
            { id: "hall", header: "Hall", cell: (row) => row.hallName },
            { id: "amount", header: "Total", align: "right", cell: (row) => formatRs(row.amount) },
            { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paidAmount ?? 0) },
            { id: "remain", header: "Remaining", align: "right", cell: (row) => formatRs(row.remainingAmount ?? Math.max(row.amount - (row.paidAmount ?? 0), 0)) },
            { id: "pay", header: "Payment", cell: (row) => row.paymentStatus || "—" },
            { id: "method", header: "Method", cell: (row) => row.paymentMethod },
            { id: "desc", header: "Description", cell: (row) => row.description || "—" },
          ]}
          rows={data.expenses}
          rowKey={(row) => row.id}
          emptyTitle="No posted expenses"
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
      title="Financial Overview Report"
      description="Operational money totals from posted documents. Not a profit statement."
      range={range}
      onRangeChange={setRange}
      dataReady
      sourceNote={SOURCE}
      limitedNote={data.note}
      exportPayload={{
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
      }}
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
        </ReportSection>
      </div>
      <ReportSection title="Sales detail (period)">
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Invoice", cell: (row) => row.number },
            { id: "customer", header: "Customer", cell: (row) => row.personName },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amt", header: "Total", align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
          ]}
          rows={data.invoices}
          rowKey={(row) => row.id}
          emptyTitle="No posted sales in range"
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
      title="Dana Purchase Report"
      description="Posted Dana purchases with supplier, KG and payment status."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "dana-purchase-report",
        title: "Dana Purchase Report",
        headers: ["Date", "Purchase", "Supplier", "KG", "Amount (PKR)", "Paid (PKR)", "Outstanding (PKR)"],
        rows: data.purchases.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount), formatRs(row.paidAmount), formatRs(row.outstandingAmount)]),
        totalRow: ["", "", "Totals", formatKg(data.totalKg), formatRs(data.totalAmount), "", formatRs(data.totalOutstanding)],
      }}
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
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Purchase", cell: (row) => row.number },
            { id: "supplier", header: "Supplier", cell: (row) => row.personName },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle="No Dana purchases in range"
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
      title="Sales Report"
      description="Posted sales invoices with quantities and payment balances."
      range={range}
      onRangeChange={(value) => {
        setRange(value);
        setPage(1);
      }}
      filters={<ExtraFilters person />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "sales-report",
        title: "Sales Report",
        headers: ["Date", "Invoice", "Customer", "KG", "Total (PKR)", "Received (PKR)", "Outstanding (PKR)", "Status"],
        rows: data.invoices.map((row) => [row.date, row.number, row.personName, formatKg(row.totalKg), formatRs(row.totalAmount), formatRs(row.receivedAmount), formatRs(row.outstandingAmount), row.paymentStatus]),
        totalRow: ["", "", "Totals", formatKg(data.totalKg), formatRs(data.totalAmount), formatRs(data.totalReceived), formatRs(data.totalOutstanding), ""],
      }}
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
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Invoice", cell: (row) => row.number },
            { id: "customer", header: "Customer", cell: (row) => row.personName },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.totalKg) },
            { id: "total", header: "Total", align: "right", cell: (row) => formatRs(row.totalAmount) },
            { id: "out", header: "Outstanding", align: "right", cell: (row) => formatRs(row.outstandingAmount) },
            { id: "status", header: "Payment", cell: (row) => row.paymentStatus },
          ]}
          rows={rows}
          rowKey={(row) => row.id}
          emptyTitle="No posted sales in range"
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
      title="Stock Report"
      description="Current Dana and finished bag availability from MySQL stock lots."
      range={{ from: "", to: "" }}
      onRangeChange={() => undefined}
      showDateRange={false}
      filters={<ExtraFilters product />}
      dataReady
      sourceNote={SOURCE}
      exportPayload={{
        fileName: "stock-report",
        title: "Stock Report",
        headers: ["Section", "Item", "Available KG"],
        rows: data.rows.map((row) => [row.section, row.name, formatKg(row.availableKg)]),
        totalRow: ["", "Total Dana + Finished", formatKg(data.totalDanaKg + data.totalFinishedKg)],
      }}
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
            { id: "section", header: "Section", cell: (row) => row.section },
            { id: "name", header: "Item", cell: (row) => row.name },
            { id: "kg", header: "Available KG", align: "right", cell: (row) => formatKg(row.availableKg) },
          ]}
          rows={data.rows}
          rowKey={(row) => row.id}
          emptyTitle="No stock records"
        />
      </ReportSection>
    </ReportShell>
  );
}
