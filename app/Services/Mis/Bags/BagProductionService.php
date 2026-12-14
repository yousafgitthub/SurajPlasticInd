<?php

namespace App\Services\Mis\Bags;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\Machine;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Services\Mis\DocumentNumberService;
use App\Services\Mis\UnaccountedProductionService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class BagProductionService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly BagProductionPostingService $posting,
        private readonly UnaccountedProductionService $unaccounted,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = BagProductionBatch::query()
            ->select([
                'id', 'number', 'batch_date', 'product_id', 'hall_id', 'machine_id', 'operator',
                'finished_kg', 'waste_kg', 'total_dana_kg', 'unaccounted_kg', 'status',
            ])
            ->with(['product:id,name', 'hall:id,name', 'machine:id,name']);

        if (! empty($filters['product_id'])) {
            $query->where('product_id', $filters['product_id']);
        }
        if (! empty($filters['hall_id'])) {
            $query->where('hall_id', $filters['hall_id']);
        }
        if (! empty($filters['machine_id'])) {
            $query->where('machine_id', $filters['machine_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('batch_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('batch_date', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhere('operator', 'like', $needle)
                    ->orWhereHas('product', fn ($p) => $p->where('name', 'like', $needle))
                    ->orWhereHas('hall', fn ($h) => $h->where('name', 'like', $needle))
                    ->orWhereHas('machine', fn ($m) => $m->where('name', 'like', $needle));
            });
        }

        $sort = $filters['sort'] ?? 'batch_date';
        $dir = ($filters['dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $allowed = ['batch_date', 'number', 'finished_kg', 'waste_kg', 'total_dana_kg', 'status'];
        if (! in_array($sort, $allowed, true)) {
            $sort = 'batch_date';
        }

        return $query
            ->orderBy($sort, $dir)
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (BagProductionBatch $batch) => $this->transformListRow($batch));
    }

    /**
     * @return array{postedCount: int, postedDanaKg: float, postedFinishedKg: float, postedWasteKg: float, postedUnaccountedKg: float}
     */
    public function postedSummaries(): array
    {
        $row = BagProductionBatch::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('
                COUNT(*) as posted_count,
                COALESCE(SUM(total_dana_kg), 0) as posted_dana_kg,
                COALESCE(SUM(finished_kg), 0) as posted_finished_kg,
                COALESCE(SUM(waste_kg), 0) as posted_waste_kg,
                COALESCE(SUM(unaccounted_kg), 0) as posted_unaccounted_kg
            ')
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedDanaKg' => round((float) ($row?->posted_dana_kg ?? 0), 3),
            'postedFinishedKg' => round((float) ($row?->posted_finished_kg ?? 0), 3),
            'postedWasteKg' => round((float) ($row?->posted_waste_kg ?? 0), 3),
            'postedUnaccountedKg' => round((float) ($row?->posted_unaccounted_kg ?? 0), 3),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?BagProductionBatch $existing, array $payload, int $userId): BagProductionBatch
    {
        $inputs = $this->normalizeInputs($payload['inputs'] ?? [], $existing);
        $product = BagProduct::query()->find((int) ($payload['product_id'] ?? 0));
        $machine = Machine::query()->find((int) ($payload['machine_id'] ?? 0));
        if ($machine && (int) $machine->hall_id !== (int) ($payload['hall_id'] ?? 0)) {
            throw new \InvalidArgumentException('Selected machine does not belong to the selected hall.');
        }

        $errors = BagProductionValidation::validate($payload, $inputs, $this->availableByLot($existing), $product);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $inputs, $userId) {
            if ($existing) {
                $locked = BagProductionBatch::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft batches can be edited.');
                }
            }

            $batch = $existing ?? new BagProductionBatch;
            if (! $batch->exists) {
                $year = (int) date('Y', strtotime((string) $payload['batch_date']));
                $batch->number = $this->numbers->next('bag_production', 'BP', $year);
                $batch->created_by = $userId;
            }

            $totals = $this->totals($inputs, (float) $payload['finished_kg']);
            $batch->fill([
                'batch_date' => $payload['batch_date'],
                'product_id' => $payload['product_id'],
                'hall_id' => $payload['hall_id'],
                'machine_id' => $payload['machine_id'],
                'operator' => trim((string) ($payload['operator'] ?? '')),
                'shift' => trim((string) ($payload['shift'] ?? '')),
                'finished_kg' => $totals['finished_kg'],
                'waste_kg' => $totals['waste_kg'],
                'total_dana_kg' => $totals['total_dana_kg'],
                'unaccounted_kg' => $totals['unaccounted_kg'],
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $batch->save();

            $batch->inputs()->delete();
            foreach ($inputs as $index => $line) {
                $batch->inputs()->create([...$line, 'line_order' => $index]);
            }

            return $batch->fresh(['inputs.danaLot', 'product', 'hall', 'machine']);
        });
    }

    public function post(int $batchId): BagProductionBatch
    {
        $batch = BagProductionBatch::query()->with(['inputs.danaLot', 'product'])->findOrFail($batchId);

        return $this->posting->post($batch);
    }

    public function cancel(int $batchId): BagProductionBatch
    {
        $batch = BagProductionBatch::query()->findOrFail($batchId);

        return $this->posting->cancel($batch);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function danaLotOptions(?BagProductionBatch $existing = null): array
    {
        $keepIds = $existing?->inputs->pluck('dana_lot_id')->all() ?? [];

        $lots = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where(function ($q) use ($keepIds) {
                $q->where('available_kg', '>', MisMath::KG_EPS);
                if ($keepIds !== []) {
                    $q->orWhereIn('id', $keepIds);
                }
            })
            ->orderBy('id')
            ->get(['id', 'category_id', 'color', 'available_kg']);

        $categories = DanaCategory::query()
            ->whereIn('id', $lots->pluck('category_id')->filter()->unique())
            ->get(['id', 'name', 'kg_per_bag', 'is_active'])
            ->keyBy('id');

        $groups = [];
        foreach ($lots as $lot) {
            $key = $this->danaGroupKey((int) $lot->category_id, (string) $lot->color);
            if (! isset($groups[$key])) {
                $category = $categories->get((int) $lot->category_id);
                $groups[$key] = [
                    'key' => $key,
                    'categoryId' => (int) $lot->category_id,
                    'categoryName' => $category?->name,
                    'color' => (string) $lot->color,
                    'availableKg' => 0.0,
                    'kgPerBag' => $category?->bagModeKgPerBag(),
                ];
            }
            $groups[$key]['availableKg'] += (float) $lot->available_kg;
        }

        return collect($groups)
            ->map(function (array $group) {
                $group['availableKg'] = round((float) $group['availableKg'], 3);

                return $group;
            })
            ->sortBy(fn (array $group) => mb_strtolower(($group['categoryName'] ?? '').' '.$group['color']))
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateFinishedLots(array $filters): LengthAwarePaginator
    {
        $query = StockLot::query()
            ->where('stock_kind', 'finished')
            ->where(function ($q) {
                $q->where('available_kg', '>', MisMath::KG_EPS)
                    ->orWhere('produced_kg', '>', MisMath::KG_EPS)
                    ->orWhere('sold_kg', '>', MisMath::KG_EPS);
            })
            ->with(['product:id,name']);

        if (! empty($filters['product_id'])) {
            $query->where('product_id', $filters['product_id']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->whereHas('product', fn ($p) => $p->where('name', 'like', $needle));
        }

        return $query
            ->orderByDesc('last_movement_at')
            ->paginate(12)
            ->withQueryString()
            ->through(fn (StockLot $lot) => [
                'id' => $lot->id,
                'productId' => $lot->product_id,
                'productName' => $lot->product?->name,
                'availableKg' => (float) $lot->available_kg,
                'producedKg' => (float) $lot->produced_kg,
                'soldKg' => (float) $lot->sold_kg,
                'adjustedKg' => (float) $lot->adjusted_kg,
                'lastMovementAt' => $lot->last_movement_at?->toIso8601String(),
            ]);
    }

    /**
     * @return array{availableKg: float, producedKg: float, soldKg: float, productsWithStock: int}
     */
    public function finishedSummaries(): array
    {
        $row = StockLot::query()
            ->where('stock_kind', 'finished')
            ->selectRaw('
                COALESCE(SUM(available_kg), 0) as available_kg,
                COALESCE(SUM(produced_kg), 0) as produced_kg,
                COALESCE(SUM(sold_kg), 0) as sold_kg,
                COALESCE(SUM(CASE WHEN available_kg > 0.0005 THEN 1 ELSE 0 END), 0) as products_with_stock
            ')
            ->first();

        return [
            'availableKg' => round((float) ($row?->available_kg ?? 0), 3),
            'producedKg' => round((float) ($row?->produced_kg ?? 0), 3),
            'soldKg' => round((float) ($row?->sold_kg ?? 0), 3),
            'productsWithStock' => (int) ($row?->products_with_stock ?? 0),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function productStockRows(): array
    {
        $lots = StockLot::query()
            ->where('stock_kind', 'finished')
            ->get(['product_id', 'available_kg', 'produced_kg', 'sold_kg'])
            ->keyBy('product_id');

        return BagProduct::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (BagProduct $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'availableKg' => (float) ($lots->get($product->id)?->available_kg ?? 0),
                'producedKg' => (float) ($lots->get($product->id)?->produced_kg ?? 0),
                'soldKg' => (float) ($lots->get($product->id)?->sold_kg ?? 0),
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateFinishedMovements(array $filters): LengthAwarePaginator
    {
        $query = StockMovement::query()
            ->whereHas('lot', fn ($q) => $q->where('stock_kind', 'finished'))
            ->with(['lot.product:id,name']);

        if (! empty($filters['product_id'])) {
            $query->whereHas('lot', fn ($q) => $q->where('product_id', $filters['product_id']));
        }

        return $query
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->paginate(20, ['*'], 'moves_page')
            ->withQueryString()
            ->through(fn (StockMovement $move) => [
                'id' => $move->id,
                'type' => $move->movement_type,
                'qtyKg' => (float) $move->qty_kg,
                'note' => $move->note,
                'occurredAt' => $move->occurred_at?->toIso8601String(),
                'productName' => $move->lot?->product?->name,
                'referenceType' => $move->reference_type,
                'referenceId' => $move->reference_id,
            ]);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function lotMovements(int $lotId): array
    {
        return StockMovement::query()
            ->where('lot_id', $lotId)
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->get(['id', 'movement_type', 'qty_kg', 'note', 'occurred_at', 'reference_type', 'reference_id'])
            ->map(fn (StockMovement $move) => [
                'id' => $move->id,
                'type' => $move->movement_type,
                'qtyKg' => (float) $move->qty_kg,
                'note' => $move->note,
                'occurredAt' => $move->occurred_at?->toIso8601String(),
                'referenceType' => $move->reference_type,
                'referenceId' => $move->reference_id,
            ])
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function transformBatch(BagProductionBatch $batch): array
    {
        $batch->loadMissing(['inputs.danaLot', 'product', 'hall', 'machine']);
        $categories = DanaCategory::query()->get(['id', 'name'])->keyBy('id');
        $totals = $this->unaccounted->bagTotals($batch);

        return [
            'id' => $batch->id,
            'number' => $batch->number,
            'date' => $batch->batch_date->format('Y-m-d'),
            'productId' => $batch->product_id,
            'productName' => $batch->product?->name,
            'hallId' => $batch->hall_id,
            'hallName' => $batch->hall?->name,
            'machineId' => $batch->machine_id,
            'machineName' => $batch->machine?->name,
            'operator' => $batch->operator,
            'shift' => $batch->shift,
            'notes' => $batch->notes,
            'finishedKg' => $totals['finishedKg'],
            'wasteKg' => $totals['wasteKg'],
            'totalDanaKg' => $totals['danaKg'],
            'differenceKg' => (float) MisMath::roundKg($totals['finishedKg'] - $totals['danaKg']),
            'unaccountedKg' => $totals['unaccountedKg'],
            'status' => $batch->status->value,
            'postedAt' => $batch->posted_at?->toIso8601String(),
            'inputs' => $batch->inputs->map(function ($line) use ($categories) {
                $lot = $line->danaLot;
                $label = trim(($categories->get($lot?->category_id)?->name ?? 'Dana').' / '.($lot?->color ?? ''));

                return [
                    'id' => $line->id,
                    'danaLotId' => $line->dana_lot_id,
                    'qtyKg' => (float) $line->qty_kg,
                    'categoryId' => $lot?->category_id,
                    'color' => $lot?->color ?? '',
                    'groupKey' => $this->danaGroupKey((int) ($lot?->category_id ?? 0), (string) ($lot?->color ?? '')),
                    'lotLabel' => $label,
                ];
            })->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function transformListRow(BagProductionBatch $batch): array
    {
        return [
            'id' => $batch->id,
            'number' => $batch->number,
            'batch_date' => $batch->batch_date->format('Y-m-d'),
            'operator' => $batch->operator,
            'finished_kg' => (float) $batch->finished_kg,
            'waste_kg' => (float) $batch->waste_kg,
            'total_dana_kg' => (float) $batch->total_dana_kg,
            'difference_kg' => (float) MisMath::roundKg((float) $batch->finished_kg - (float) $batch->total_dana_kg),
            'unaccounted_kg' => (float) $batch->unaccounted_kg,
            'status' => $batch->status->value,
            'product' => $batch->product ? ['id' => $batch->product->id, 'name' => $batch->product->name] : null,
            'hall' => $batch->hall ? ['id' => $batch->hall->id, 'name' => $batch->hall->name] : null,
            'machine' => $batch->machine ? ['id' => $batch->machine->id, 'name' => $batch->machine->name] : null,
        ];
    }

    /**
     * @return array<int, float>
     */
    private function availableByLot(?BagProductionBatch $existing): array
    {
        $available = StockLot::query()
            ->where('stock_kind', 'dana')
            ->get(['id', 'available_kg'])
            ->mapWithKeys(fn (StockLot $lot) => [$lot->id => (float) $lot->available_kg])
            ->all();

        if ($existing && $existing->status === DocumentStatus::Posted) {
            foreach ($existing->inputs as $line) {
                $id = (int) $line->dana_lot_id;
                $available[$id] = ($available[$id] ?? 0) + (float) $line->qty_kg;
            }
        }

        return $available;
    }

    /**
     * Client-submitted waste/difference are ignored. Totals come from Dana rows + finished KG.
     *
     * @param  list<array<string, mixed>>  $inputs
     * @return array<string, string>
     */
    private function totals(array $inputs, float $finishedKg): array
    {
        $danaKg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $inputs)));

        return BagProductionValidation::metrics($danaKg, $finishedKg);
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeInputs(mixed $lines, ?BagProductionBatch $existing = null): array
    {
        $direct = [];
        $groups = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $qty = (float) ($line['qty_kg'] ?? 0);
            $danaLotId = (int) ($line['dana_lot_id'] ?? 0);
            $categoryId = (int) ($line['category_id'] ?? 0);
            $color = trim((string) ($line['color'] ?? ''));

            if ($qty <= 0 && $danaLotId === 0 && $categoryId === 0) {
                continue;
            }

            if ($categoryId > 0) {
                $key = $this->danaGroupKey($categoryId, $color);
                if (! isset($groups[$key])) {
                    $groups[$key] = [
                        'category_id' => $categoryId,
                        'color' => $color,
                        'qty_kg' => 0.0,
                    ];
                }
                $groups[$key]['qty_kg'] += $qty;

                continue;
            }

            if ($danaLotId > 0) {
                $direct[] = [
                    'dana_lot_id' => $danaLotId,
                    'qty_kg' => MisMath::roundKg($qty),
                ];
            }
        }

        $allocated = $groups === [] ? [] : $this->allocateGroupedInputs(array_values($groups), $existing);

        return [...$allocated, ...$direct];
    }

    /**
     * @param  list<array{category_id: int, color: string, qty_kg: float}>  $groups
     * @return list<array<string, mixed>>
     */
    private function allocateGroupedInputs(array $groups, ?BagProductionBatch $existing): array
    {
        $available = $this->availableLotsForGroups($existing);
        $out = [];

        foreach ($groups as $group) {
            $key = $this->danaGroupKey((int) $group['category_id'], (string) $group['color']);
            $remaining = (float) $group['qty_kg'];
            $lots = $available[$key] ?? [];
            $availableKg = array_sum(array_map(fn (array $lot) => (float) $lot['available'], $lots));

            if ($remaining - $availableKg > MisMath::KG_EPS) {
                throw new \InvalidArgumentException(
                    'Dana consumption '.MisMath::roundKg($remaining).' KG exceeds available '.MisMath::roundKg($availableKg).' KG for this Dana type.'
                );
            }

            foreach ($lots as $index => $lot) {
                if ($remaining <= MisMath::KG_EPS) {
                    break;
                }
                $take = min($remaining, (float) $lot['available']);
                if ($take <= MisMath::KG_EPS) {
                    continue;
                }
                $out[] = [
                    'dana_lot_id' => (int) $lot['id'],
                    'qty_kg' => MisMath::roundKg($take),
                ];
                $remaining -= $take;
                $available[$key][$index]['available'] = (float) $lot['available'] - $take;
            }
        }

        return $out;
    }

    /**
     * @return array<string, list<array{id: int, available: float}>>
     */
    private function availableLotsForGroups(?BagProductionBatch $existing): array
    {
        $availableByLot = $this->availableByLot($existing);
        $lots = StockLot::query()
            ->where('stock_kind', 'dana')
            ->orderBy('id')
            ->get(['id', 'category_id', 'color']);

        $grouped = [];
        foreach ($lots as $lot) {
            $qty = (float) ($availableByLot[$lot->id] ?? 0);
            if ($qty <= MisMath::KG_EPS) {
                continue;
            }
            $key = $this->danaGroupKey((int) $lot->category_id, (string) $lot->color);
            $grouped[$key][] = [
                'id' => (int) $lot->id,
                'available' => $qty,
            ];
        }

        return $grouped;
    }

    private function danaGroupKey(int $categoryId, string $color): string
    {
        return $categoryId.'|'.mb_strtolower(trim($color));
    }
}
