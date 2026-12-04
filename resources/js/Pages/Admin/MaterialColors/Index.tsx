import { useMemo, useState } from "react";
import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { SearchInput } from "@/components/ui/SearchInput";
import { Table } from "@/components/ui/Table";

type Row = {
  id: number;
  name: string;
  color_code: string | null;
  description: string | null;
  is_active: boolean;
  in_use: boolean;
};

export default function MaterialColorsIndex({ colors }: { colors: Row[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return colors;
    return colors.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        (row.description ?? "").toLowerCase().includes(needle) ||
        (row.color_code ?? "").toLowerCase().includes(needle),
    );
  }, [colors, query]);

  return (
    <div>
      <Head title="Colors" />
      <PageHeader
        title="Colors"
        description="Master colors for plastic receiving, sorting, and stock labels."
        actions={<PrimaryButton href="/admin/material-colors/create">Add color</PrimaryButton>}
      />
      <div className="listing-toolbar mt-4">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search colors…"
          aria-label="Search colors"
          className="w-full sm:max-w-sm"
        />
        <p className="text-sm text-brand-muted">
          {filtered.length} of {colors.length} shown
        </p>
      </div>
      {colors.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No colors yet. Add colors used on the factory floor (for example White, Green, or Mixed).</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No colors match your search.</p>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Color</th>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                <th>Usage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((color) => (
                <tr key={color.id}>
                  <td>
                    {color.color_code ? (
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-5 w-5 rounded-full border border-brand-border"
                          style={{ backgroundColor: color.color_code }}
                          aria-hidden
                        />
                        <span className="font-mono text-xs text-brand-muted">{color.color_code}</span>
                      </span>
                    ) : (
                      <span className="text-sm text-brand-muted">—</span>
                    )}
                  </td>
                  <td className="font-medium">{color.name}</td>
                  <td className="max-w-xs truncate text-sm text-brand-muted">{color.description || "—"}</td>
                  <td>
                    <StatusBadge status={color.is_active ? "active" : "inactive"} label={color.is_active ? "Active" : "Inactive"} />
                  </td>
                  <td className="text-sm text-brand-muted">{color.in_use ? "In use" : "—"}</td>
                  <td className="text-right">
                    <Link href={`/admin/material-colors/${color.id}/edit`} className="text-sm font-medium text-brand-emerald hover:underline">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}