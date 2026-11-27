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
import { danaCategoryName } from "@/dana/utils";
import { formatKg } from "@/lib/format";
import { categoryName } from "@/rawPlastic/utils";
import { useFactoryStore } from "@/store/FactoryStore";

export function ProductionDetailPage({ batchId }: { batchId: string }) {
  const toast = useToast();
  const { danaBatchById, state, cancelDanaProduction, persistenceNote, lotById } = useFactoryStore();
  const batch = danaBatchById(batchId);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!batch) {
    return (
      <DetailPage
        title="Batch not found"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Production", href: "/dana/production" },
        ]}
      >
        <OutlineButton href="/dana/production">Back to list</OutlineButton>
      </DetailPage>
    );
  }

  const hall = state.halls.find((entry) => entry.id === batch.hallId);
  const machine = state.machines.find((entry) => entry.id === batch.machineId);
  const rawMoves = state.movements.filter(
    (entry) => entry.referenceType === "dana_production" && entry.referenceId === batch.id,
  );
  const danaMoves = state.danaMovements.filter(
    (entry) => entry.referenceType === "dana_production" && entry.referenceId === batch.id,
  );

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
        meta={<StatusBadge status={batch.status} />}
        actions={
          <>
            {batch.status === "draft" ? (
              <PrimaryButton href={`/dana/production/${batch.id}/edit`}>Edit draft</PrimaryButton>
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
        <p className="mb-4 text-xs font-medium text-[#0f766e]">{persistenceNote}</p>
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: batch.date },
                { label: "Hall", value: hall?.name ?? "—" },
                { label: "Machine", value: machine?.name ?? "—" },
                { label: "Operator", value: batch.operator || "—" },
                { label: "Shift", value: batch.shift || "—" },
                { label: "Input KG", value: `${formatKg(batch.totalInputKg)} KG` },
                { label: "Good Dana KG", value: `${formatKg(batch.totalGoodOutputKg)} KG` },
                { label: "Scrap KG", value: `${formatKg(batch.totalWasteKg)} KG` },
                { label: "Unaccounted KG", value: `${formatKg(batch.unaccountedKg)} KG` },
                { label: "Notes", value: batch.notes || "—" },
              ]}
            />
          </DetailPanel>

          <DetailPanel title="Raw plastic inputs">
            <Table>
              <thead>
                <tr>
                  <th>Lot</th>
                  <th>Material</th>
                  <th className="text-right">Consumed KG</th>
                </tr>
              </thead>
              <tbody>
                {batch.inputs.map((line) => {
                  const lot = lotById(line.rawLotId);
                  return (
                    <tr key={line.id}>
                      <td className="font-mono text-xs">{line.rawLotId}</td>
                      <td>
                        {lot
                          ? `${categoryName(state.categories, lot.categoryId)} / ${lot.color}`
                          : "Lot removed"}
                      </td>
                      <td className="text-right">{formatKg(line.qtyKg)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </DetailPanel>

          <DetailPanel title="Good Dana outputs">
            <Table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Color</th>
                  <th className="text-right">KG</th>
                </tr>
              </thead>
              <tbody>
                {batch.outputs.map((line) => (
                  <tr key={line.id}>
                    <td>{danaCategoryName(state.danaCategories, line.categoryId)}</td>
                    <td>{line.color}</td>
                    <td className="text-right">{formatKg(line.qtyKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>

          <DetailPanel title="Scrap / waste">
            {batch.wastes.length ? (
              <Table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Note</th>
                    <th className="text-right">KG</th>
                  </tr>
                </thead>
                <tbody>
                  {batch.wastes.map((line) => (
                    <tr key={line.id}>
                      <td>{danaCategoryName(state.danaCategories, line.categoryId)}</td>
                      <td>{line.note || "—"}</td>
                      <td className="text-right">{formatKg(line.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-brand-muted">No scrap recorded on this batch.</p>
            )}
          </DetailPanel>

          <DetailPanel title="Stock movements">
            <p className="mb-2 text-sm text-brand-muted">Raw plastic consumption</p>
            {rawMoves.length ? (
              <ul className="mb-4 space-y-1 text-sm">
                {rawMoves.map((move) => (
                  <li key={move.id}>
                    {move.note}: {formatKg(move.qtyKg)} KG
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-brand-muted">None (draft or cancelled).</p>
            )}
            <p className="mb-2 text-sm text-brand-muted">Manufactured Dana receipts</p>
            {danaMoves.length ? (
              <ul className="space-y-1 text-sm">
                {danaMoves.map((move) => (
                  <li key={move.id}>
                    {move.note}: {formatKg(move.qtyKg)} KG ·{" "}
                    <Link href="/dana/inventory" className="text-brand-emerald hover:underline">
                      inventory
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
        title="Cancel this Dana batch?"
        description="Posted stock movements will reverse. Unaccounted KG is cleared with the batch."
        confirmLabel="Cancel batch"
        tone="danger"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          const result = cancelDanaProduction(batch.id);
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
