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
      <Head title={t("materialColors")} />
      <PageHeader
        title={t("materialColors")}
        description={t("masterColorsHelp")}
        actions={
          <>
            <ListExcelButton
              payload={{
                fileName: "material-colors",
                title: t("materialColors"),
                headers: [t("name"), t("colorCode"), t("description"), t("status")],
                rows: filtered.map((row) => [
                  row.name,
                  row.color_code ?? "—",
                  row.description ?? "—",
                  row.is_active ? t("active") : t("inactive"),
                ]),
              }}
            />
            <PrimaryButton href="/admin/material-colors/create">{t("addColor")}</PrimaryButton>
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
          {t("showing")} {filtered.length} {t("of")} {colors.length}
        </p>
      </div>
      {colors.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title={t("noColors")}
            description={t("addColorsHelp")}
            action={<PrimaryButton href="/admin/material-colors/create">{t("addColor")}</PrimaryButton>}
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
                <th>{t("colorCode")}</th>
                <th>{t("name")}</th>
                <th>{t("description")}</th>
                <th>{t("status")}</th>
                <th>{t("usage")}</th>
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
                    <StatusBadge status={color.is_active ? "active" : "inactive"} label={color.is_active ? t("active") : t("inactive")} />
                  </td>
                  <td className="text-sm text-brand-muted">{color.in_use ? t("inUse") : "—"}</td>
                  <td className="text-right">
                    <Link href={`/admin/material-colors/${color.id}/edit`} className="text-sm font-medium text-brand-emerald hover:underline">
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