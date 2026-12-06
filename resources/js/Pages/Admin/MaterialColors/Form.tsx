import { useMemo, useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { ConfirmationDialog, Field, Input, PrimaryButton, SecondaryButton, Textarea } from "@/components/ui";

type Color = {
  id: number;
  name: string;
  color_code: string | null;
  description: string | null;
  is_active: boolean;
  in_use?: boolean;
};

function normalizeHex(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

export default function MaterialColorForm({ color }: { color?: Color }) {
  const editing = Boolean(color?.id);
  const form = useForm({
    name: color?.name ?? "",
    color_code: color?.color_code ?? "",
    description: color?.description ?? "",
    is_active: color?.is_active ?? true,
  });
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const preview = useMemo(() => {
    const code = normalizeHex(form.data.color_code);
    return /^#[0-9A-Fa-f]{6}$/.test(code) ? code : null;
  }, [form.data.color_code]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (editing && color!.is_active && !form.data.is_active) {
      setConfirmDeactivate(true);
      return;
    }
    save();
  };

  const save = () => {
    form.setData(
      "color_code",
      form.data.color_code.trim() ? normalizeHex(form.data.color_code) : "",
    );
    if (editing) {
      form.put(`/admin/material-colors/${color!.id}`);
    } else {
      form.post("/admin/material-colors");
    }
  };

  return (
    <div>
      <Head title={editing ? "Edit color" : "Add color"} />
      <PageHeader
        title={editing ? "Edit color" : "Add color"}
        description="Active colors appear on plastic receiving and sorting forms. Optional HEX codes show a swatch in dropdowns."
      />
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="Color name" htmlFor="name" error={form.errors.name} required>
          <Input id="name" value={form.data.name} onChange={(event) => form.setData("name", event.target.value)} required />
        </Field>
        <Field label="Color code" htmlFor="color_code" error={form.errors.color_code} hint="Optional HEX, e.g. #FFFFFF">
          <div className="flex items-center gap-3">
            <Input
              id="color_code"
              value={form.data.color_code}
              placeholder="#RRGGBB"
              onChange={(event) => form.setData("color_code", event.target.value)}
              className="font-mono"
            />
            <input
              type="color"
              aria-label="Pick color visually"
              value={preview ?? "#cccccc"}
              disabled={!preview}
              className="h-10 w-12 cursor-pointer rounded border border-brand-border bg-white disabled:cursor-not-allowed disabled:opacity-50"
              onChange={(event) => form.setData("color_code", event.target.value)}
            />
            {preview ? (
              <span className="text-sm text-brand-muted" aria-live="polite">
                Preview
              </span>
            ) : null}
          </div>
        </Field>
        <Field label="Description" htmlFor="description" error={form.errors.description}>
          <Textarea
            id="description"
            rows={3}
            value={form.data.description}
            onChange={(event) => form.setData("description", event.target.value)}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData("is_active", event.target.checked)} />
          Active (available on new receiving and sorting lines)
        </label>
        {color?.in_use ? (
          <p className="text-sm text-brand-muted">
            This color is used on transactions. Deactivate instead of deleting to preserve existing records.
          </p>
        ) : null}
        <div className="flex gap-2">
          <PrimaryButton type="submit" processing={form.processing}>
            Save
          </PrimaryButton>
          <SecondaryButton href="/admin/material-colors">Cancel</SecondaryButton>
        </div>
      </form>

      <ConfirmationDialog
        open={confirmDeactivate}
        title="Deactivate color?"
        description="Inactive colors are hidden from new lines. Posted receipts and sorting outputs keep their color labels."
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