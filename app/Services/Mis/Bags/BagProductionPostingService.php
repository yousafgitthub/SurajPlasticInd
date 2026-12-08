<?php

namespace App\Services\Mis\Bags;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Support\Mis\FinishedLotService;
use App\Support\Mis\MisMath;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class BagProductionPostingService
{
    public function __construct(private readonly FinishedLotService $finishedLots) {}

    public function post(BagProductionBatch $batch): BagProductionBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = BagProductionBatch::query()
                ->lockForUpdate()
                ->with(['inputs.danaLot', 'product'])
                ->findOrFail($batch->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft batches can be posted.');
            }

            $ref = (string) $locked->id;
            if (StockMovement::query()->where('reference_type', 'bag_production')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Bag production already posted.');
            }

            $postedAt = now();
            $danaKg = (float) $locked->inputs->sum('qty_kg');
            $metrics = BagProductionValidation::metrics($danaKg, (float) $locked->finished_kg);
            $locked->fill([
                'total_dana_kg' => $metrics['total_dana_kg'],
                'finished_kg' => $metrics['finished_kg'],
                'waste_kg' => $metrics['waste_kg'],
                'unaccounted_kg' => $metrics['unaccounted_kg'],
            ]);
            $locked->save();

            $danaNames = DanaCategory::query()->pluck('name', 'id');

            foreach ($locked->inputs as $input) {
                $lot = StockLot::query()->lockForUpdate()->findOrFail($input->dana_lot_id);
                if ($lot->stock_kind !== 'dana') {
                    throw new RuntimeException('Input must be Dana stock.');
                }
                if ((float) $lot->available_kg + MisMath::KG_EPS < (float) $input->qty_kg) {
                    throw new RuntimeException('Insufficient Dana KG.');
                }
                $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $input->qty_kg);
                $lot->last_movement_at = $postedAt;
                $lot->save();

                $label = trim(($danaNames[$lot->category_id] ?? 'Dana').' / '.$lot->color);
                StockMovement::query()->create([
                    'lot_id' => $lot->id,
                    'movement_type' => 'bag_out',
                    'qty_kg' => MisMath::roundKg(-(float) $input->qty_kg),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'bag_production',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} consumed {$label}",
                ]);
            }

            $finished = $this->finishedLots->findOrCreate((int) $locked->product_id, $postedAt);
            $qty = (float) $locked->finished_kg;
            $finished->available_kg = MisMath::roundKg((float) $finished->available_kg + $qty);
            $finished->produced_kg = MisMath::roundKg((float) $finished->produced_kg + $qty);
            $finished->last_movement_at = $postedAt;
            $finished->save();

            StockMovement::query()->create([
                'lot_id' => $finished->id,
                'movement_type' => 'production_in',
                'qty_kg' => MisMath::roundKg($qty),
                'occurred_at' => $postedAt,
                'reference_type' => 'bag_production',
                'reference_id' => $ref,
                'note' => "{$locked->number} → ".($locked->product?->name ?? 'finished bags'),
            ]);

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh(['inputs.danaLot', 'product', 'hall', 'machine']);
        });
    }

    public function cancel(BagProductionBatch $batch): BagProductionBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = BagProductionBatch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Already cancelled.');
            }
            if ($locked->status === DocumentStatus::Posted) {
                $this->assertFinishedNotOversold($locked);
                $this->undoMovements((string) $locked->id);
            }
            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked;
        });
    }

    private function assertFinishedNotOversold(BagProductionBatch $batch): void
    {
        $finished = StockLot::query()
            ->where('stock_kind', 'finished')
            ->where('product_id', $batch->product_id)
            ->lockForUpdate()
            ->first();
        if (! $finished) {
            return;
        }
        $nextAvailable = (float) $finished->available_kg - (float) $batch->finished_kg;
        if ($nextAvailable + MisMath::KG_EPS < 0) {
            throw new RuntimeException('Finished goods from this batch have already been sold. Cancel related sales first.');
        }
    }

    private function undoMovements(string $ref): void
    {
        $moves = StockMovement::query()
            ->where('reference_type', 'bag_production')
            ->where('reference_id', $ref)
            ->lockForUpdate()
            ->get();

        foreach ($moves as $move) {
            $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
            if (! $lot) {
                continue;
            }
            $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
            if ($move->movement_type === 'production_in') {
                $lot->produced_kg = MisMath::roundKg(max((float) $lot->produced_kg - (float) $move->qty_kg, 0));
            }
            $lot->last_movement_at = now();
            $lot->save();
        }

        $lotIds = $moves->pluck('lot_id');
        StockMovement::query()->where('reference_type', 'bag_production')->where('reference_id', $ref)->delete();
        StockLot::deleteEmptyOrphansTouchedBy($lotIds);
    }
}
