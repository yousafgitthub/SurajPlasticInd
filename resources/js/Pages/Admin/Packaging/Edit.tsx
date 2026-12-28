import { Head, useForm } from "@inertiajs/react";
import { FormPage } from "@/components/patterns/FormPage";
import { Badge, Input, OutlineButton, PrimaryButton, Table, useToast } from "@/components/ui";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type PackagingRow = {
  id: number;
  name: string;
  kgPerBag: number | null;
  isActive: boolean;
};

type PackagingPayload = {
  bagProducts: PackagingRow[];
  danaCategories: PackagingRow[];
};

type PackagingFormRow = {
  id: number;
  kg_per_bag: string;
};

function toFormRows(rows: PackagingRow[]): PackagingFormRow[] {
  return rows.map((row) => ({
    id: row.id,
    kg_per_bag: row.kgPerBag != null && row.kgPerBag > 0 ? String(row.kgPerBag) : "",
  }));
}

export default function PackagingEdit({ packaging }: { packaging: PackagingPayload }) {
  const toast = useToast();
  const form = useForm({
    bag_products: toFormRows(packaging.bagProducts),
    dana_categories: toFormRows(packaging.danaCategories),
  });

  const packagingError = (prefix: string, index: number) =>
    (form.errors as Record<string, string | undefined>)[`${prefix}.${index}.kg_per_bag`];

  return (
    <>
      <Head title={t("packagingSettings")} />
      <FormPage
        title={t("packagingSettings")}
        description={t("packagingHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("administration"), href: "/administration" },
          { label: t("packagingSettings") },
        ]}
        errorSummary={
          Object.keys(form.errors).length ? (
            <ul className="list-disc space-y-1 pl-5">
              {Object.values(form.errors).map((error) => (
                <li key={error}>{simpleFieldError(error) ?? error}</li>
              ))}
            </ul>
          ) : null
        }
        onSubmit={() => {
          form.put("/admin/packaging", {
            preserveScroll: true,
            onSuccess: () => toast.push({ tone: "success", title: t("packagingSaved") }),
          });
        }}
        footer={
          <>
            <OutlineButton
              type="button"
              onClick={() => {
                form.setData({
                  bag_products: toFormRows(packaging.bagProducts),
                  dana_categories: toFormRows(packaging.danaCategories),
                });
                form.clearErrors();
              }}
            >
              {t("reset")}
            </OutlineButton>
            <PrimaryButton type="submit" processing={form.processing}>
              {t("save")}
            </PrimaryButton>
          </>
        }
      >
        <div className="space-y-8 sm:col-span-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-brand-navy">{t("finishedBags")}</h3>
            {packaging.bagProducts.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noBagProducts")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("product")}</th>
                    <th>{t("status")}</th>
                    <th className="text-right">{t("kg")}</th>
                  </tr>
                </thead>
                <tbody>
                  {packaging.bagProducts.map((product, index) => (
                    <tr key={product.id}>
                      <td className="font-medium text-brand-navy">{product.name}</td>
                      <td>
                        <Badge variant={product.isActive ? "success" : "neutral"}>
                          {product.isActive ? t("active") : t("inactive")}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <Input
                          id={`bag-kg-${product.id}`}
                          aria-label={`${t("kgPerBag")}: ${product.name}`}
                          type="text"
                          inputMode="decimal"
                          className="ml-auto max-w-[8rem] text-right"
                          value={form.data.bag_products[index]?.kg_per_bag ?? ""}
                          aria-invalid={packagingError("bag_products", index) ? true : undefined}
                          placeholder="—"
                          onChange={(event) =>
                            form.setData(
                              "bag_products",
                              form.data.bag_products.map((row, i) =>
                                i === index ? { ...row, kg_per_bag: event.target.value } : row,
                              ),
                            )
                          }
                        />
                        {packagingError("bag_products", index) ? (
                          <p className="field-error mt-1 text-left" role="alert">
                            {packagingError("bag_products", index)}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-brand-navy">{t("danaType")}</h3>
            {packaging.danaCategories.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noDanaCategoriesYet")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("category")}</th>
                    <th>{t("status")}</th>
                    <th className="text-right">{t("kg")}</th>
                  </tr>
                </thead>
                <tbody>
                  {packaging.danaCategories.map((category, index) => (
                    <tr key={category.id}>
                      <td className="font-medium text-brand-navy">{category.name}</td>
                      <td>
                        <Badge variant={category.isActive ? "success" : "neutral"}>
                          {category.isActive ? t("active") : t("inactive")}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <Input
                          id={`dana-kg-${category.id}`}
                          aria-label={`${t("kgPerBag")}: ${category.name}`}
                          type="text"
                          inputMode="decimal"
                          className="ml-auto max-w-[8rem] text-right"
                          value={form.data.dana_categories[index]?.kg_per_bag ?? ""}
                          aria-invalid={packagingError("dana_categories", index) ? true : undefined}
                          placeholder="—"
                          onChange={(event) =>
                            form.setData(
                              "dana_categories",
                              form.data.dana_categories.map((row, i) =>
                                i === index ? { ...row, kg_per_bag: event.target.value } : row,
                              ),
                            )
                          }
                        />
                        {packagingError("dana_categories", index) ? (
                          <p className="field-error mt-1 text-left" role="alert">
                            {packagingError("dana_categories", index)}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </div>
      </FormPage>
    </>
  );
}
