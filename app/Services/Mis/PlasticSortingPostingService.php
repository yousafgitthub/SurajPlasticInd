<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\SortingBatch;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Support\Mis\MisMath;
use App\Support\Mis\RawPlasticLotService;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class PlasticSortingPostingService
{
    public function __construct(private readonly RawPlasticLotService $lots) {}

    public function post(SortingBatch $batch): SortingBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = SortingBatch::query()->lockForUpdate()->with(['outputs.category', 'sourceLot.category'])->findOrFail($batch->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft sorting batches can be posted.');
            }

            $ref = (string) $locked->id;
            if (StockMovement::query()->where('reference_type', 'sorting')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Sorting posting already recorded.');
            }

            $source = StockLot::query()->lockForUpdate()->findOrFail($locked->source_lot_id);
            if ($source->sorted_state !== 'unsorted') {
                throw new RuntimeException('Source lot must be unsorted.');
            }
            if ((float) $source->available_kg + MisMath::KG_EPS < (float) $locked->input_kg) {
                throw new RuntimeException('Insufficient KG on source lot.');
            }

            $postedAt = now();
            $personId = (int) $source->person_id;
            $receiptRef = (string) $source->source_receipt_id;
            $avgRate = (float) $source->avg_rate;

            $before = (float) $source->available_kg;
            $source->available_kg = MisMath::roundKg($before - (float) $locked->input_kg);
            $source->last_movement_at = $postedAt;
            $source->save();

            StockMovement::query()->create([
                'lot_id' => $source->id,
                'movement_type' => 'sorting_out',
                'qty_kg' => MisMath::roundKg(-(float) $locked->input_kg),
                'occurred_at' => $postedAt,
                'reference_type' => 'sorting',
                'reference_id' => $ref,
                'note' => "{$locked->number} sorted from lot",
            ]);

            foreach ($locked->outputs as $line) {
                $lot = $this->lots->findOrCreateRawLot(
                    $personId,
                    $receiptRef,
                    (int) $line->category_id,
                    $line->color,
                    'sorted',
                    $avgRate,
                    $postedAt,
                );
                $lot->available_kg = MisMath::roundKg((float) $lot->available_kg + (float) $line->qty_kg);
                $lot->last_movement_at = $postedAt;
                $lot->save();

                StockMovement::query()->create([
                    'lot_id' => $lot->id,
                    'movement_type' => 'sorting_in',
                    'qty_kg' => MisMath::roundKg((float) $line->qty_kg),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'sorting',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} → ".$line->category?->name,
                ]);
            }

            if ((float) $locked->unsorted_remainder_kg > MisMath::KG_EPS) {
                $remainder = $this->lots->findOrCreateRawLot(
                    $personId,
                    $receiptRef,
                    (int) $source->category_id,
                    $source->color,
                    'unsorted',
                    $avgRate,
                    $postedAt,
                );
                if ($remainder->id === $source->id) {
                    // Source qty already reduced by full input; add remainder back.
                    $remainder->available_kg = MisMath::roundKg((float) $remainder->available_kg + (float) $locked->unsorted_remainder_kg);
                } else {
                    $remainder->available_kg = MisMath::roundKg((float) $remainder->available_kg + (float) $locked->unsorted_remainder_kg);
                }
                $remainder->last_movement_at = $postedAt;
                $remainder->save();

                StockMovement::query()->create([
                    'lot_id' => $remainder->id,
                    'movement_type' => 'sorting_remainder',
                    'qty_kg' => MisMath::roundKg((float) $locked->unsorted_remainder_kg),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'sorting',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} unsorted remainder",
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh(['outputs.category', 'sourceLot.category']);
        });
    }

    public function reversePosted(SortingBatch $batch): void
    {
        DB::transaction(function () use ($batch) {
            $locked = SortingBatch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($locked->status !== DocumentStatus::Posted) {
                return;
            }
            $this->undoMovements((string) $locked->id);
            $locked->status = DocumentStatus::Draft;
            $locked->posted_at = null;
            $locked->save();
        });
    }

    public function cancel(SortingBatch $batch): SortingBatch
    {
        return DB::transaction(function () use ($batch) {
            $locked = SortingBatch::query()->lockForUpdate()->findOrFail($batch->id);

            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Sorting batch is already cancelled.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                $this->undoMovements((string) $locked->id);
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked->fresh(['outputs.category', 'sourceLot']);
        });
    }

    private function undoMovements(string $ref): void
    {
        $moves = StockMovement::query()
            ->where('reference_type', 'sorting')
            ->where('reference_id', $ref)
            ->lockForUpdate()
            ->get();

        foreach ($moves as $move) {
            $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
            if ($lot) {
                $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
                $lot->last_movement_at = now();
                $lot->save();
            }
        }

        StockMovement::query()
            ->where('reference_type', 'sorting')
            ->where('reference_id', $ref)
            ->delete();

        StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where('available_kg', '<=', MisMath::KG_EPS)
            ->delete();
    }
}