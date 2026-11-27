"use client";

import { useState } from "react";
import { Link } from "@inertiajs/react";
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
import { bagProductName } from "@/bags/utils";
import { danaCategoryName } from "@/dana/utils";
import { formatKg } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function BagProductionDetailPage({ batchId }: { batchId: string }) {
  const toast = useToast();
  const { bagBatchById, state, cancelBagProduction, persistenceNote } = useFactoryStore();
  const batch = bagBatchById(batchId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!batch) {
    return (
      <DetailPage
        title="Batch not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Bag Production", href: "/bags/production" },
        ]}
      >
        <OutlineButton href="/bags/production">Back to list</OutlineButton>
      </DetailPage>
    );
  }

  const hall = state.halls.find((entry) => entry.id === batch.hallId);
  const machine = state.machines.find((entry) => entry.id === batch.machineId);
  const danaMoves = state.danaMovements.filter(
    (entry) => entry.referenceType === "bag_production" && entry.referenceId === batch.id,
  );
  const finishedMoves = state.finishedMovements.filter(
    (entry) => entry.referenceType === "bag_production" && entry.referenceId === batch.id,
  );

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
        meta={<StatusBadge status={batch.status} />}
        actions={
          <>
            {batch.status === "draft" ? (
              <PrimaryButton href={`/bags/production/${batch.id}/edit`}>Edit draft</PrimaryButton>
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
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: batch.date },
                { label: "Product", value: bagProductName(state.bagProducts, batch.productId) },
                { label: "Hall", value: hall?.name ?? "—" },
                { label: "Machine", value: machine?.name ?? "—" },
                { label: "Operator", value: batch.operator || "—" },
                { label: "Shift", value: batch.shift || "—" },
                { label: "Dana consumed", value: `${formatKg(batch.totalDanaKg)} KG` },
                { label: "Finished KG", value: `${formatKg(batch.finishedKg)} KG` },
                { label: "Waste KG", value: `${formatKg(batch.wasteKg)} KG` },
                { label: "Unaccounted KG", value: `${formatKg(batch.unaccountedKg)} KG` },
                { label: "Notes", value: batch.notes || "—" },
              ]}
            />
          </DetailPanel>

          <DetailPanel title="Dana consumption">
            <Table>
              <thead>
                <tr>
                  <th>Dana type</th>
                  <th>Color</th>
                  <th>Source</th>
                  <th className="text-right">Consumed KG</th>
                </tr>
              </thead>
              <tbody>
                {batch.inputs.map((line) => {
                  const lot = state.danaLots.find((entry) => entry.id === line.danaLotId);
                  return (
                    <tr key={line.id}>
                      <td>
                        {lot
                          ? danaCategoryName(state.danaCategories, lot.categoryId)
                          : "Lot removed"}
                      </td>
                      <td>{lot?.color ?? "—"}</td>
                      <td>{lot?.source ?? "—"}</td>
                      <td className="text-right">{formatKg(line.qtyKg)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </DetailPanel>

          <DetailPanel title="Stock movements">
            <p className="mb-2 text-sm text-brand-muted">Dana consumption</p>
            {danaMoves.length ? (
              <ul className="mb-4 space-y-1 text-sm">
                {danaMoves.map((move) => (
                  <li key={move.id}>
                    {move.note}: {formatKg(move.qtyKg)} KG ·{" "}
                    <Link href="/dana/inventory" className="text-brand-emerald hover:underline">
                      Dana inventory
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-brand-muted">None (draft or cancelled).</p>
            )}
            <p className="mb-2 text-sm text-brand-muted">Finished goods receipt</p>
            {finishedMoves.length ? (
              <ul className="space-y-1 text-sm">
                {finishedMoves.map((move) => (
                  <li key={move.id}>
                    {move.note}: {formatKg(move.qtyKg)} KG ·{" "}
                    <Link href="/bags/finished" className="text-brand-emerald hover:underline">
                      finished stock
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-muted">None (draft or cancelled).</p>
            )}
          </DetailPanel>
        </div>
      </DetailPage>

      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel this bag batch?"
        description="Dana consumption and finished stock movements for this batch will reverse."
        confirmLabel="Cancel batch"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelBagProduction(batch.id);
          if (!result.ok) {
            toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
            return;
          }
          toast.push({ tone: "success", title: "Batch cancelled", description: persistenceNote });
        }}
      />
    </>
  );
}
