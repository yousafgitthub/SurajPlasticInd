import { Head, useForm } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Field, Input, PrimaryButton, SecondaryButton } from "@/components/ui";

type Color = {
  id: number;
  name: string;
  is_active: boolean;
  in_use?: boolean;
};

export default function MaterialColorForm({ color }: { color?: Color }) {
  const editing = Boolean(color?.id);
  const form = useForm({
    name: color?.name ?? "",
    is_active: color?.is_active ?? true,
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (editing) {
      form.put(`/admin/material-colors/${color!.id}`);
    } else {
      form.post("/admin/material-colors");
    }
  };

  return (
    <div>
      <Head title={editing ? "Edit color" : "New color"} />
      <PageHeader
        title={editing ? "Edit material color" : "New material color"}
        description="Colors populate dropdowns on plastic receiving and sorting."
      />
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="Name" htmlFor="name" error={form.errors.name} required>
          <Input id="name" value={form.data.name} onChange={(event) => form.setData("name", event.target.value)} required />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData("is_active", event.target.checked)} />
          Active (show on new factory forms)
        </label>
        {color?.in_use ? (
          <p className="text-sm text-brand-muted">This color is referenced by transactions. Deactivating keeps history intact.</p>
        ) : null}
        <div className="flex gap-2">
          <PrimaryButton type="submit" disabled={form.processing}>
            Save
          </PrimaryButton>
          <SecondaryButton href="/admin/material-colors">Cancel</SecondaryButton>
        </div>
      </form>
    </div>
  );
}