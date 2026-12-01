import { Head, useForm } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Field, Input, PrimaryButton, SecondaryButton } from "@/components/ui";

type Category = {
  id: number;
  name: string;
  is_unsorted_bucket: boolean;
  is_active: boolean;
  in_use?: boolean;
};

export default function MaterialCategoryForm({ category }: { category?: Category }) {
  const editing = Boolean(category?.id);
  const form = useForm({
    name: category?.name ?? "",
    is_unsorted_bucket: category?.is_unsorted_bucket ?? false,
    is_active: category?.is_active ?? true,
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (editing) {
      form.put(`/admin/material-categories/${category!.id}`);
    } else {
      form.post("/admin/material-categories");
    }
  };

  return (
    <div>
      <Head title={editing ? "Edit category" : "New category"} />
      <PageHeader
        title={editing ? "Edit material category" : "New material category"}
        description="Categories appear on plastic receiving and sorting forms when active."
      />
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="Name" htmlFor="name" error={form.errors.name} required>
          <Input
            id="name"
            value={form.data.name}
            onChange={(event) => form.setData("name", event.target.value)}
            required
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.data.is_unsorted_bucket}
            onChange={(event) => form.setData("is_unsorted_bucket", event.target.checked)}
          />
          Unsorted / mixed bucket (arrives unsorted for later sorting)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData("is_active", event.target.checked)} />
          Active (show on new factory forms)
        </label>
        {category?.in_use ? (
          <p className="text-sm text-brand-muted">This category is referenced by transactions. Deactivating keeps history intact.</p>
        ) : null}
        <div className="flex gap-2">
          <PrimaryButton type="submit" disabled={form.processing}>
            Save
          </PrimaryButton>
          <SecondaryButton href="/admin/material-categories">Cancel</SecondaryButton>
        </div>
      </form>
    </div>
  );
}