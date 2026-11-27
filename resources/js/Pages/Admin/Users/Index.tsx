import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { Table } from "@/components/ui/Table";

type UserRow = {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

type Paginated<T> = {
  data: T[];
  links: { url: string | null; label: string; active: boolean }[];
};

export default function UsersIndex({ users }: { users: Paginated<UserRow> }) {
  return (
    <div>
      <Head title="Users" />
      <PageHeader
        title="Users"
        description="Create and manage factory MIS sign-in accounts."
        actions={<PrimaryButton href="/admin/users/create">New user</PrimaryButton>}
      />
      <div className="mt-4">
        <Table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.data.map((user) => (
              <tr key={user.id}>
                <td className="font-medium">{user.name}</td>
                <td>{user.email}</td>
                <td className="capitalize">{user.role}</td>
                <td>{user.is_active ? "Active" : "Inactive"}</td>
                <td className="text-right">
                  <Link href={`/admin/users/${user.id}/edit`} className="text-sm font-medium text-brand-emerald hover:underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}