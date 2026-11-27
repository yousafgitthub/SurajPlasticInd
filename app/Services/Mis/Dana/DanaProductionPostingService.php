<?php

namespace App\Services\Mis\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Support\Mis\DanaLotService;
use App\Support\Mis\MisMath;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class DanaProductionPostingService
{
    public function __construct(private readonly DanaLotService $danaLots) {}

    public function post(DanaProductionBatch $batch): DanaProductionBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = DanaProductionBatch::query()
                ->lockForUpdate()
                ->with(['inputs.rawLot.category', 'outputs.category'])
                ->findOrFail($batch->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft batches can be posted.');
            }

            $ref = (string) $locked->id;
            if (StockMovement::query()->where('reference_type', 'dana_production')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Dana production already posted.');
            }

            $postedAt = now();
            foreach ($locked->inputs as $input) {
                $lot = StockLot::query()->lockForUpdate()->findOrFail($input->raw_lot_id);
                if ($lot->stock_kind !== 'raw_plastic') {
                    throw new RuntimeException('Input must be raw plastic stock.');
                }
                if ((float) $lot->available_kg + MisMath::KG_EPS < (float) $input->qty_kg) {
                    throw new RuntimeException('Insufficient raw plastic KG.');
                }
                $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $input->qty_kg);
                $lot->last_movement_at = $postedAt;
                $lot->save();

                StockMovement::query()->create([
                    'lot_id' => $lot->id,
                    'movement_type' => 'production_out',
                    'qty_kg' => MisMath::roundKg(-(float) $input->qty_kg),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'dana_production',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} consumed ".$lot->category?->name,
                ]);
            }

            foreach ($locked->outputs as $output) {
                $category = $output->category;
                if ($category && ! $category->creates_dana_stock) {
                    continue;
                }
                $danaLot = $this->danaLots->findOrCreate(
                    (int) $output->category_id,
                    $output->color,
                    'manufactured',
                    $ref,
                    null,
                    (int) $locked->hall_id,
                    0,
                    $postedAt,
                );
                $danaLot->available_kg = MisMath::roundKg((float) $danaLot->available_kg + (float) $output->qty_kg);
                $danaLot->last_movement_at = $postedAt;
                $danaLot->save();

                StockMovement::query()->create([
                    'lot_id' => $danaLot->id,
                    'movement_type' => 'production_in',
                    'qty_kg' => MisMath::roundKg((float) $output->qty_kg),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'dana_production',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} → ".$category?->name,
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh(['inputs', 'outputs', 'wastes']);
        });
    }

    public function reversePosted(DanaProductionBatch $batch): void
    {
        DB::transaction(function () use ($batch) {
            $locked = DanaProductionBatch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($locked->status !== DocumentStatus::Posted) {
                return;
            }
            $this->undoMovements((string) $locked->id);
            $locked->status = DocumentStatus::Draft;
            $locked->posted_at = null;
            $locked->save();
        });
    }

    public function cancel(DanaProductionBatch $batch): DanaProductionBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = DanaProductionBatch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Already cancelled.');
            }
            if ($locked->status === DocumentStatus::Posted) {
                $this->undoMovements((string) $locked->id);
            }
            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked;
        });
    }

    private function undoMovements(string $ref): void
    {
        $moves = StockMovement::query()
            ->where('reference_type', 'dana_production')
            ->where('reference_id', $ref)
            ->lockForUpdate()
            ->get();

        foreach ($moves as $move) {
            $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
            if (! $lot) {
                continue;
            }
            $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
            $lot->last_movement_at = now();
            $lot->save();
        }

        StockMovement::query()->where('reference_type', 'dana_production')->where('reference_id', $ref)->delete();
        StockLot::query()->where('available_kg', '<=', MisMath::KG_EPS)->whereIn('stock_kind', ['raw_plastic', 'dana'])->delete();
    }
}