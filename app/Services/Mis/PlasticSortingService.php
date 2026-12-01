<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\SortingBatch;
use App\Models\Mis\SortingOutputLine;
use App\Models\Mis\StockLot;
use App\Models\Mis\MaterialColor;
use App\Support\Mis\MasterDataCatalog;
use App\Support\Mis\MaterialLineRules;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class PlasticSortingService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly PlasticSortingPostingService $posting,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function history(array $filters): LengthAwarePaginator
    {
        $query = SortingBatch::query()
            ->select([
                'id', 'number', 'batch_date', 'source_lot_id', 'source_receipt_id',
                'hall', 'operator', 'input_kg', 'unsorted_remainder_kg', 'status', 'posted_at',
            ])
            ->with(['sourceLot:id,category_id,color', 'sourceLot.category:id,name', 'outputs:id,sorting_batch_id,category_id,qty_kg']);

        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(fn ($q) => $q->where('number', 'like', $needle)->orWhere('operator', 'like', $needle));
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query
            ->orderByDesc('batch_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (SortingBatch $batch) => $this->transformBatch($batch));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function unsortedLots(): array
    {
        return StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where('sorted_state', 'unsorted')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->with(['person:id,name', 'category:id,name'])
            ->orderByDesc('last_movement_at')
            ->get()
            ->map(fn (StockLot $lot) => [
                'id' => $lot->id,
                'personName' => $lot->person?->name,
                'categoryName' => $lot->category?->name,
                'color' => $lot->color,
                'availableKg' => (float) $lot->available_kg,
                'sourceReceiptId' => $lot->source_receipt_id,
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function save(?SortingBatch $existing, array $payload, int $userId): SortingBatch
    {
        $sourceLot = StockLot::query()->findOrFail($payload['source_lot_id']);
        if ($sourceLot->sorted_state !== 'unsorted') {
            throw new \InvalidArgumentException('Choose an unsorted lot with available KG.');
        }

        $outputs = $this->normalizeOutputs($payload['outputs'] ?? []);
        $available = (float) $sourceLot->available_kg;
        if ($existing && $existing->status === DocumentStatus::Posted && $existing->source_lot_id === $sourceLot->id) {
            $available = (float) MisMath::roundKg($available + (float) $existing->input_kg);
        }

        $errors = SortingValidation::validate([
            'batch_date' => $payload['batch_date'] ?? null,
            'source_lot_id' => $sourceLot->id,
            'input_kg' => $payload['input_kg'] ?? 0,
            'unsorted_remainder_kg' => $payload['unsorted_remainder_kg'] ?? 0,
        ], $outputs, $available);

        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $outputs, $sourceLot, $userId) {
            if ($existing) {
                $locked = SortingBatch::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status === DocumentStatus::Cancelled) {
                    throw new \RuntimeException('Cancelled sorting batches cannot be edited.');
                }
                if ($locked->status === DocumentStatus::Posted) {
                    $this->posting->reversePosted($locked);
                    $locked->refresh();
                }
            }

            $batch = $existing ?? new SortingBatch;
            if (! $batch->exists) {
                $year = (int) date('Y', strtotime((string) $payload['batch_date']));
                $batch->number = $this->numbers->next('sorting', 'PS', $year);
                $batch->created_by = $userId;
            }

            $batch->fill([
                'batch_date' => $payload['batch_date'],
                'source_lot_id' => $sourceLot->id,
                'source_receipt_id' => (string) $sourceLot->source_receipt_id,
                'hall' => trim((string) ($payload['hall'] ?? '')),
                'operator' => trim((string) ($payload['operator'] ?? '')),
                'notes' => trim((string) ($payload['notes'] ?? '')),
                'input_kg' => MisMath::roundKg((float) $payload['input_kg']),
                'unsorted_remainder_kg' => MisMath::roundKg((float) ($payload['unsorted_remainder_kg'] ?? 0)),
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $batch->save();

            $batch->outputs()->delete();
            foreach ($outputs as $index => $line) {
                $batch->outputs()->create([...$line, 'line_order' => $index]);
            }

            return $batch->fresh(['outputs.category', 'sourceLot.category']);
        });
    }

    public function post(int $batchId): SortingBatch
    {
        $batch = SortingBatch::query()->with(['outputs.category', 'sourceLot'])->findOrFail($batchId);

        return $this->posting->post($batch);
    }

    public function cancel(int $batchId): SortingBatch
    {
        return $this->posting->cancel(SortingBatch::query()->findOrFail($batchId));
    }

    private function transformBatch(SortingBatch $batch): array
    {
        $classified = $batch->outputs->sum(fn ($line) => (float) $line->qty_kg);

        return [
            'id' => $batch->id,
            'number' => $batch->number,
            'date' => $batch->batch_date->format('Y-m-d'),
            'sourceLotId' => $batch->source_lot_id,
            'sourceReceiptId' => $batch->source_receipt_id,
            'hall' => $batch->hall,
            'operator' => $batch->operator,
            'inputKg' => (float) $batch->input_kg,
            'unsortedRemainderKg' => (float) $batch->unsorted_remainder_kg,
            'classifiedKg' => (float) MisMath::roundKg($classified),
            'status' => $batch->status->value,
            'lotLabel' => ($batch->sourceLot?->category?->name ?? 'Lot').' · '.$batch->sourceLot?->color,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $outputs
     * @return array<int, array<string, mixed>>
     */
    private function normalizeOutputs(array $outputs): array
    {
        $normalized = [];
        foreach ($outputs as $line) {
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                continue;
            }
            $colorId = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);
            if ($colorId === null) {
                throw new \InvalidArgumentException('Please select a color for each classified output line.');
            }

            $normalized[] = [
                'category_id' => (int) $line['category_id'],
                'color_id' => $colorId,
                'qty_kg' => MisMath::roundKg((float) $line['qty_kg']),
            ];
        }

        if ($normalized === []) {
            throw new \InvalidArgumentException('Add at least one classified output line with KG.');
        }

        MasterDataCatalog::assertSortingOutputs($normalized);

        $colors = MaterialColor::query()
            ->whereIn('id', collect($normalized)->pluck('color_id'))
            ->get()
            ->keyBy('id');
        return array_map(function (array $line) use ($colors) {
            $color = $colors->get($line['color_id']);

            return [
                ...$line,
                'color' => $color?->name ?? '',
            ];
        }, $normalized);
    }
}