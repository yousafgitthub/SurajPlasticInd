import { useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { ConfirmationDialog, Field, Input, PrimaryButton, SecondaryButton, Textarea } from "@/components/ui";

type Category = {
  id: number;
  name: string;
  description: string | null;
  is_unsorted_bucket: boolean;
  is_active: boolean;
  in_use?: boolean;
};

export default function MaterialCategoryForm({ category }: { category?: Category }) {
  const editing = Boolean(category?.id);
  const form = useForm({
    name: category?.name ?? "",
    description: category?.description ?? "",
    is_unsorted_bucket: category?.is_unsorted_bucket ?? false,
    is_active: category?.is_active ?? true,
  });
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (editing && category!.is_active && !form.data.is_active) {
      setConfirmDeactivate(true);
      return;
    }
    save();
  };

  const save = () => {
    if (editing) {
      form.put(`/admin/material-categories/${category!.id}`);
    } else {
      form.post("/admin/material-categories");
    }
  };

  return (
    <div>
      <Head title={editing ? "Edit category" : "Add category"} />
      <PageHeader
        title={editing ? "Edit category" : "Add category"}
        description="Active categories appear on plastic receiving and sorting forms."
      />
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="Category name" htmlFor="name" error={form.errors.name} required>
          <Input
            id="name"
            value={form.data.name}
            onChange={(event) => form.setData("name", event.target.value)}
            required
          />
        </Field>
        <Field label="Description" htmlFor="description" error={form.errors.description} hint="Optional notes for administrators.">
          <Textarea
            id="description"
            rows={3}
            value={form.data.description}
            onChange={(event) => form.setData("description", event.target.value)}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.data.is_unsorted_bucket}
            onChange={(event) => form.setData("is_unsorted_bucket", event.target.checked)}
          />
          Unsorted / mixed bucket (for arrivals that still need sorting)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData("is_active", event.target.checked)} />
          Active (available on new receiving and sorting lines)
        </label>
        {category?.in_use ? (
          <p className="text-sm text-brand-muted">
            This category is used on transactions. You cannot delete it — deactivate to hide it from new entries while keeping history.
          </p>
        ) : null}
        <div className="flex gap-2">
          <PrimaryButton type="submit" processing={form.processing}>
            Save
          </PrimaryButton>
          <SecondaryButton href="/admin/material-categories">Cancel</SecondaryButton>
        </div>
      </form>

      <ConfirmationDialog
        open={confirmDeactivate}
        title="Deactivate category?"
        description="Inactive categories are hidden from new receiving and sorting lines. Existing stock and documents keep their category."
        confirmLabel="Deactivate"
        tone="danger"
        onCancel={() => setConfirmDeactivate(false)}
        onConfirm={() => {
          setConfirmDeactivate(false);
          save();
        }}
      />
    </div>
  );
}