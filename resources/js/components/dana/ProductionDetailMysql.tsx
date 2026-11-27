import { useState } from "react";
import { router } from "@inertiajs/react";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  ConfirmationDialog,
  DetailGrid,
  DetailPanel,
  OutlineButton,
  PrimaryButton,
  StatusBadge,
  Table,
  useToast,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import type { DanaBatchDetail, DanaMovementRow } from "./danaProductionTypes";

export function ProductionDetailMysql({ batch, movements }: { batch: DanaBatchDetail; movements: DanaMovementRow[] }) {
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const formError = undefined;

  const cancel = () => {
    router.post(
      `/dana/production/${batch.id}/cancel`,
      {},
      {
        onError: (errors) => {
          const message = typeof errors.batch === "string" ? errors.batch : "Cancel failed.";
          toast.push({ tone: "danger", title: "Could not cancel", description: message });
        },
      },
    );
  };

  return (
    <>
      <DetailPage
        title={batch.number}
        description="Inputs, good Dana, scrap, and unaccounted difference for this machine batch."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Production", href: "/dana/production" },
          { label: batch.number },
        ]}
        meta={<StatusBadge status={batch.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {batch.status === "draft" ? <PrimaryButton href={`/dana/production/${batch.id}/edit`}>Edit draft</PrimaryButton> : null}
            {batch.status === "draft" ? (
              <PrimaryButton
                type="button"
                onClick={() =>
                  router.post(`/dana/production/${batch.id}/post`, {}, { onError: (errors) => toast.push({ tone: "danger", title: typeof errors.batch === "string" ? errors.batch : "Post failed." }) })
                }
              >
                Post
              </PrimaryButton>
            ) : null}
            {batch.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel batch
              </OutlineButton>
            ) : null}
            <OutlineButton href="/dana/inventory">Dana inventory</OutlineButton>
          </>
        }
      >
        {formError ? <p className="mb-3 text-sm text-brand-danger">{formError}</p> : null}
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: batch.date },
                { label: "Hall", value: batch.hallName ?? "—" },
                { label: "Machine", value: batch.machineName ?? "—" },
                { label: "Operator", value: batch.operator || "—" },
                { label: "Shift", value: batch.shift || "—" },
                { label: "Notes", value: batch.notes || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Totals">
            <DetailGrid
              items={[
                { label: "Input", value: `${formatKg(batch.totalInputKg)} KG` },
                { label: "Good Dana", value: `${formatKg(batch.totalGoodOutputKg)} KG` },
                { label: "Scrap", value: `${formatKg(batch.totalWasteKg)} KG` },
                { label: "Unaccounted", value: `${formatKg(batch.unaccountedKg)} KG` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Raw plastic inputs">
            <Table>
              <thead>
                <tr>
                  <th>Lot</th>
                  <th className="text-right">KG</th>
                </tr>
              </thead>
              <tbody>
                {batch.inputs.map((line) => (
                  <tr key={line.id}>
                    <td>{line.lotLabel}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title="Good Dana outputs">
            <Table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Color</th>
                  <th className="text-right">KG</th>
                </tr>
              </thead>
              <tbody>
                {batch.outputs.map((line) => (
                  <tr key={line.id}>
                    <td>{line.categoryName}</td>
                    <td>{line.color}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title="Scrap">
            {batch.wastes.length === 0 ? (
              <p className="text-sm text-brand-muted">No scrap lines on this batch.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">KG</th>
                  </tr>
                </thead>
                <tbody>
                  {batch.wastes.map((line) => (
                    <tr key={line.id}>
                      <td>{line.categoryName}</td>
                      <td>{line.note || "—"}</td>
                      <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title="Stock movements">
            {movements.length === 0 ? (
              <p className="text-sm text-brand-muted">No stock movements until the batch is posted.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">KG</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((move) => (
                    <tr key={move.id}>
                      <td>{move.type}</td>
                      <td>{move.note}</td>
                      <td className="text-right tabular-nums">{formatKg(move.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this Dana batch?"
        description="Posted stock movements will be reversed. This cannot be used if bag production has already consumed the Dana lots."
        confirmLabel="Cancel batch"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          cancel();
        }}
      />
    </>
  );
}
