import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListExcelButton } from "@/components/ui/ListExcelButton";
import { Table } from "@/components/ui/Table";
import { t } from "@/lib/labels";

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
      <Head title={t("users")} />
      <PageHeader
        title={t("users")}
        description={t("usersHelp")}
        actions={
          <>
            <ListExcelButton
              payload={{
                fileName: "users",
                title: t("users"),
                headers: [t("name"), t("email"), t("role"), t("status")],
                rows: users.data.map((user) => [user.name, user.email, user.role === "admin" ? t("administratorRole") : user.role === "staff" ? t("staffRole") : user.role, user.is_active ? t("active") : t("inactive")]),
              }}
            />
            <PrimaryButton href="/admin/users/create">{t("newUser")}</PrimaryButton>
          </>
        }
      />
      <div className="mt-4">
        {users.data.length === 0 ? (
          <EmptyState
            title={t("noUsersYet")}
            description={t("addStaffHelp")}
            action={<PrimaryButton href="/admin/users/create">{t("newUser")}</PrimaryButton>}
          />
        ) : (
        <Table>
          <thead>
            <tr>
              <th>{t("name")}</th>
              <th>{t("email")}</th>
              <th>{t("role")}</th>
              <th>{t("status")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.data.map((user) => (
              <tr key={user.id}>
                <td className="font-medium">{user.name}</td>
                <td>{user.email}</td>
                <td>{user.role === "admin" ? t("administratorRole") : user.role === "staff" ? t("staffRole") : user.role}</td>
                <td>{user.is_active ? t("active") : t("inactive")}</td>
                <td className="text-right">
                  <Link href={`/admin/users/${user.id}/edit`} className="text-sm font-medium text-brand-emerald hover:underline">
                    {t("edit")}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        )}
      </div>
    </div>
  );
}
