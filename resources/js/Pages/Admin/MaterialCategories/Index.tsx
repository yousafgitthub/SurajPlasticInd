import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";

type Row = {
  id: number;
  name: string;
  is_unsorted_bucket: boolean;
  is_active: boolean;
  in_use: boolean;
};

export default function MaterialCategoriesIndex({ categories }: { categories: Row[] }) {
  return (
    <div>
      <Head title="Material categories" />
      <PageHeader
        title="Material categories"
        description="Raw plastic and sorting categories used in factory forms."
        actions={<PrimaryButton href="/admin/material-categories/create">New category</PrimaryButton>}
      />
      {categories.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No categories yet. Create the first material category.</p>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Status</th>
                <th>Usage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <td className="font-medium">{category.name}</td>
                  <td>{category.is_unsorted_bucket ? "Unsorted bucket" : "Sorted category"}</td>
                  <td>
                    <StatusBadge
                      status={category.is_active ? "active" : "inactive"}
                      label={category.is_active ? "Active" : "Inactive"}
                    />
                  </td>
                  <td className="text-sm text-brand-muted">{category.in_use ? "Referenced" : "—"}</td>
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