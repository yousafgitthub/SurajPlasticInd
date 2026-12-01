import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";

type Row = {
  id: number;
  name: string;
  is_active: boolean;
  in_use: boolean;
};

export default function MaterialColorsIndex({ colors }: { colors: Row[] }) {
  return (
    <div>
      <Head title="Material colors" />
      <PageHeader
        title="Material colors"
        description="Plastic color options for receiving, sorting, and stock."
        actions={<PrimaryButton href="/admin/material-colors/create">New color</PrimaryButton>}
      />
      {colors.length === 0 ? (
        <p className="mt-4 text-sm text-brand-muted">No colors yet. Add White, Milky, Colorful, and other factory colors here.</p>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Usage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {colors.map((color) => (
                <tr key={color.id}>
                  <td className="font-medium">{color.name}</td>
                  <td>
                    <StatusBadge status={color.is_active ? "active" : "inactive"} label={color.is_active ? "Active" : "Inactive"} />
                  </td>
                  <td className="text-sm text-brand-muted">{color.in_use ? "Referenced" : "—"}</td>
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