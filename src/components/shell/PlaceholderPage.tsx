"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DateRangeFilter,
  Drawer,
  FilterBar,
  FilterSelect,
  FormField,
  FormSection,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  SummaryCard,
  Textarea,
  sortRows,
  useToast,
  type Column,
  type DateRange,
  type SortDir,
} from "@/components/ui";

type DemoRow = {
  id: string;
  reference: string;
  party: string;
  date: string;
  qtyKg: number;
  status: string;
};

type PlaceholderPageProps = {
  label: string;
  group: string;
  href: string;
};

const emptyRows: DemoRow[] = [];

const columns: Column<DemoRow>[] = [
  {
    id: "reference",
    header: "Reference",
    sortable: true,
    sortValue: (row) => row.reference,
    cell: (row) => <span className="font-medium">{row.reference}</span>,
  },
  {
    id: "party",
    header: "Person / party",
    sortable: true,
    sortValue: (row) => row.party,
    cell: (row) => row.party,
  },
  {
    id: "date",
    header: "Date",
    sortable: true,
    sortValue: (row) => row.date,
    cell: (row) => row.date,
  },
  {
    id: "qtyKg",
    header: "Qty (KG)",
    align: "right",
    sortable: true,
    sortValue: (row) => row.qtyKg,
    cell: (row) => row.qtyKg.toLocaleString("en-US"),
  },
  {
    id: "status",
    header: "Status",
    cell: (row) => <StatusBadge status={row.status} />,
  },
];

export function PlaceholderPage({ label, group, href }: PlaceholderPageProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [draftNote, setDraftNote] = useState("");
  const [reference, setReference] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return emptyRows.filter((row) => {
      if (status !== "all" && row.status.toLowerCase() !== status) return false;
      if (range.from && row.date < range.from) return false;
      if (range.to && row.date > range.to) return false;
      if (!needle) return true;
      return row.reference.toLowerCase().includes(needle) || row.party.toLowerCase().includes(needle);
    });
  }, [query, status, range]);

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.id === sortBy);
    return sortRows(filtered, column, sortDir);
  }, [filtered, sortBy, sortDir]);

  const pageSize = 10;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <ListingPage
        title={label}
        description={`${group}. Listing layout is ready. Records and posting rules will be added in a later phase.`}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: group },
          { label },
        ]}
        actions={
          <PrimaryButton
            onClick={() => setDrawerOpen(true)}
            title={`Open a draft ${label.toLowerCase()} form`}
          >
            <Plus className="h-4 w-4" aria-hidden />
            New {label}
          </PrimaryButton>
        }
        summaries={
          <>
            <SummaryCard label="Records" value="0" hint="No posted rows yet" />
            <SummaryCard label="Drafts" value="0" tone="warning" hint="Nothing waiting to post" />
            <SummaryCard label="Today (KG)" value="0" tone="emerald" hint="Quantity posts later" />
            <SummaryCard label="Status" value={<StatusBadge status="draft" label="Not built" />} />
          </>
        }
        filters={
          <FilterBar
            actions={
              <OutlineButton
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setRange({ from: "", to: "" });
                  setPage(1);
                  toast.push({ tone: "info", title: "Filters cleared" });
                }}
              >
                Reset filters
              </OutlineButton>
            }
          >
            <SearchInput
              value={query}
              onChange={(value) => {
                setQuery(value);
                setPage(1);
              }}
              placeholder={`Search ${label.toLowerCase()}...`}
              aria-label={`Search ${label}`}
            />
            <FilterSelect
              label="Status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
              <option value="cancelled">Cancelled</option>
            </FilterSelect>
            <DateRangeFilter
              value={range}
              onChange={(value) => {
                setRange(value);
                setPage(1);
              }}
            />
          </FilterBar>
        }
        footer={<Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={setPage} />}
      >
        <DataTable
          columns={columns}
          rows={pageRows}
          rowKey={(row) => row.id}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={(nextSort, nextDir) => {
            setSortBy(nextSort);
            setSortDir(nextDir);
          }}
          emptyTitle={`No ${label.toLowerCase()} records`}
          emptyDescription="Search and filters work now. Rows will appear when this module is implemented."
          emptyAction={
            <PrimaryButton size="sm" onClick={() => setDrawerOpen(true)}>
              Start draft
            </PrimaryButton>
          }
        />
      </ListingPage>

      <Drawer
        open={drawerOpen}
        title={`New ${label}`}
        description="Draft form pattern for later modules. Nothing is saved yet."
        onClose={() => setDrawerOpen(false)}
        footer={
          <>
            <OutlineButton onClick={() => setDrawerOpen(false)}>Cancel</OutlineButton>
            <OutlineButton
              onClick={() => {
                toast.push({
                  tone: "info",
                  title: "Draft kept locally only",
                  description: "Posting is not available until the module is built.",
                });
                setDrawerOpen(false);
              }}
            >
              Save draft
            </OutlineButton>
            <PrimaryButton onClick={() => setConfirmOpen(true)}>Post</PrimaryButton>
          </>
        }
      >
        <FormSection title="Transaction" description="Date, reference, and notes follow the shared form pattern.">
          <FormField
            id={`${href}-date`}
            label="Transaction date"
            type="date"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
          />
          <FormField
            id={`${href}-ref`}
            label="Reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Auto or manual reference"
          />
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor={`${href}-notes`}>
              Notes
            </label>
            <Textarea
              id={`${href}-notes`}
              className="mt-1.5"
              value={draftNote}
              onChange={(event) => setDraftNote(event.target.value)}
              placeholder="Optional note"
            />
          </div>
        </FormSection>
      </Drawer>

      <ConfirmationDialog
        open={confirmOpen}
        title="Posting is not available yet"
        description={`${label} posting will be added in a later phase. No stock or ledger change happens now.`}
        confirmLabel="Understood"
        cancelLabel="Back"
        tone="primary"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          setDrawerOpen(false);
          toast.push({
            tone: "warning",
            title: "Post blocked",
            description: "This module is still a shell. No records were written.",
          });
        }}
      />
    </>
  );
}
