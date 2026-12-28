import { useMemo, useState } from "react";
import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListExcelButton } from "@/components/ui/ListExcelButton";
import { Table } from "@/components/ui/Table";
import { t } from "@/lib/labels";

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
      <Head title={t("materialCategories")} />
      <PageHeader
        title={t("materialCategories")}
        description={t("masterCategoriesHelp")}
        actions={
          <>
            <ListExcelButton
              payload={{
                fileName: "material-categories",
                title: t("materialCategories"),
                headers: [t("name"), t("description"), t("status")],
                rows: filtered.map((row) => [row.name, row.description ?? "—", row.is_active ? t("active") : t("inactive")]),
              }}
            />
            <PrimaryButton href="/admin/material-categories/create">{t("addCategory")}</PrimaryButton>
          </>
        }
      />
      <div className="listing-toolbar mt-4">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={t("search")}
          aria-label={t("search")}
          className="w-full sm:max-w-sm"
        />
        <p className="text-sm text-brand-muted">
          {t("showing")} {filtered.length} {t("of")} {categories.length}
        </p>
      </div>
      {categories.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title={t("noCategories")}
            description={t("addSortedTypeHelp")}
            action={<PrimaryButton href="/admin/material-categories/create">{t("addCategory")}</PrimaryButton>}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={t("noMatches")} description={t("emptyListHelp")} />
        </div>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>{t("name")}</th>
                <th>{t("description")}</th>
                <th>{t("type")}</th>
                <th>{t("status")}</th>
                <th>{t("usage")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((category) => (
                <tr key={category.id}>
                  <td className="font-medium">{category.name}</td>
                  <td className="max-w-xs truncate text-sm text-brand-muted">{category.description || "—"}</td>
                  <td>{category.is_unsorted_bucket ? t("unsortedBucket") : t("sortedCategory")}</td>
                  <td>
                    <StatusBadge
                      status={category.is_active ? "active" : "inactive"}
                      label={category.is_active ? t("active") : t("inactive")}
                    />
                  </td>
                  <td className="text-sm text-brand-muted">{category.in_use ? t("inUse") : "—"}</td>
                  <td className="text-right">
                    <Link
                      href={`/admin/material-categories/${category.id}/edit`}
                      className="text-sm font-medium text-brand-emerald hover:underline"
                    >
                      {t("edit")}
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