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
  description: string | null;
  is_unsorted_bucket: boolean;
  is_active: boolean;
  in_use: boolean;
};

export default function MaterialCategoriesIndex({ categories }: { categories: Row[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return categories;
    return categories.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        (row.description ?? "").toLowerCase().includes(needle),
    );
  }, [categories, query]);

  return (
    <div>
      <Head title="Categories" />
      <PageHeader
        title="Categories"
        description="Master categories for plastic receiving, sorting, and stock (raw material types)."
        actions={<PrimaryButton href="/admin/material-categories/create">Add category</PrimaryButton>}
      />
      <div className="listing-toolbar mt-4">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search categories…"
          aria-label="Search categories"
          className="w-full sm:max-w-sm"
        />
        <p className="text-sm text-brand-muted">
          {filtered.length} of {categories.length} shown
        </p>
      </div>
      {categories.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">
          No categories yet. Add your first category — for example sorted types such as White or Colorful, or an unsorted
          bucket for mixed arrivals.
        </p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No categories match your search.</p>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Type</th>
                <th>Status</th>
                <th>Usage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((category) => (
                <tr key={category.id}>
                  <td className="font-medium">{category.name}</td>
                  <td className="max-w-xs truncate text-sm text-brand-muted">{category.description || "—"}</td>
                  <td>{category.is_unsorted_bucket ? "Unsorted bucket" : "Sorted category"}</td>
                  <td>
                    <StatusBadge
                      status={category.is_active ? "active" : "inactive"}
                      label={category.is_active ? "Active" : "Inactive"}
                    />
                  </td>
                  <td className="text-sm text-brand-muted">{category.in_use ? "In use" : "—"}</td>
                  <td className="text-right">
                    <Link
                      href={`/admin/material-categories/${category.id}/edit`}
                      className="text-sm font-medium text-brand-emerald hover:underline"
                    >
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