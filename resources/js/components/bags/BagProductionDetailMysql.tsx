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
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { BagBatchDetail, BagMovementRow } from "./bagProductionTypes";

export function BagProductionDetailMysql({
  batch,
  movements,
}: {
  batch: BagBatchDetail;
  movements: BagMovementRow[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const cancel = () => {
    router.post(
      `/bags/production/${batch.id}/cancel`,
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
        description="Dana consumption, finished bags, waste, and stock movements for this batch."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Bag Production", href: "/bags/production" },
          { label: batch.number },
        ]}
        meta={<StatusBadge status={batch.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {batch.status === "draft" ? <PrimaryButton href={`/bags/production/${batch.id}/edit`}>Edit draft</PrimaryButton> : null}
            {batch.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/bags/production/${batch.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({
                        tone: "danger",
                        title: typeof errors.batch === "string" ? errors.batch : "Post failed.",
                      }),
                  })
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
            <OutlineButton href="/bags/finished">Finished stock</OutlineButton>
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: batch.date },
                { label: "Product", value: batch.productName ?? "—" },
                { label: "Hall", value: batch.hallName ?? "—" },
                { label: "Machine", value: batch.machineName ?? "—" },
                { label: "Operator", value: batch.operator || "—" },
                { label: "Shift", value: batch.shift || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Totals">
            <DetailGrid
              items={[
                { label: "Dana consumed", value: `${formatKg(batch.totalDanaKg)} KG` },
                { label: "Finished bags", value: `${formatKg(batch.finishedKg)} KG` },
                { label: "Production difference", value: `${formatKg(batch.differenceKg ?? batch.finishedKg - batch.totalDanaKg)} KG` },
                { label: "Production waste", value: `${formatKg(batch.wasteKg)} KG` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Dana inputs">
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
        title="Cancel this bag batch?"
        description="Posted stock movements will be reversed. This cannot be used if finished goods from this batch have already been sold."
        confirmLabel="Cancel batch"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
      />
    </>
  );
}
