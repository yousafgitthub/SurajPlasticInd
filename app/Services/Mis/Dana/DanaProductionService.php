<?php

namespace App\Services\Mis\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionInput;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\Person;
use App\Models\Mis\StockLot;
use App\Services\Mis\DocumentNumberService;
use App\Services\Mis\UnaccountedProductionService;
use App\Support\Mis\MisMath;
use App\Support\Mis\UnaccountedKg;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class DanaProductionService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly DanaProductionPostingService $posting,
        private readonly UnaccountedProductionService $unaccounted,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = DanaProductionBatch::query()
            ->select([
                'id', 'number', 'batch_date', 'hall_id', 'machine_id', 'operator',
                'total_input_kg', 'total_good_output_kg', 'total_waste_kg', 'unaccounted_kg', 'status',
            ])
            ->with(['hall:id,name', 'machine:id,name', 'outputs:id,batch_id,category_id']);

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
        if (! empty($filters['category_id'])) {
            $query->whereHas('outputs', fn ($q) => $q->where('category_id', $filters['category_id']));
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhere('operator', 'like', $needle)
                    ->orWhereHas('hall', fn ($h) => $h->where('name', 'like', $needle))
                    ->orWhereHas('machine', fn ($m) => $m->where('name', 'like', $needle));
            });
        }

        $sort = $filters['sort'] ?? 'batch_date';
        $dir = ($filters['dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $allowed = ['batch_date', 'number', 'total_input_kg', 'total_good_output_kg', 'total_waste_kg', 'status'];
        if (! in_array($sort, $allowed, true)) {
            $sort = 'batch_date';
        }

        return $query
            ->orderBy($sort, $dir)
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (DanaProductionBatch $batch) => $this->transformListRow($batch));
    }

    /**
     * @return array{postedInputKg: float, postedGoodKg: float, postedUnaccountedKg: float, postedCount: int}
     */
    public function postedSummaries(): array
    {
        $row = DanaProductionBatch::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('
                COUNT(*) as posted_count,
                COALESCE(SUM(total_input_kg), 0) as posted_input_kg,
                COALESCE(SUM(total_good_output_kg), 0) as posted_good_kg,
                COALESCE(SUM(unaccounted_kg), 0) as posted_unaccounted_kg
            ')
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedInputKg' => round((float) ($row?->posted_input_kg ?? 0), 3),
            'postedGoodKg' => round((float) ($row?->posted_good_kg ?? 0), 3),
            'postedUnaccountedKg' => round((float) ($row?->posted_unaccounted_kg ?? 0), 3),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?DanaProductionBatch $existing, array $payload, int $userId): DanaProductionBatch
    {
        $inputs = $this->normalizeInputs($payload['inputs'] ?? [], $existing);
        $outputs = $this->normalizeOutputs($payload['outputs'] ?? []);
        $wastes = $this->normalizeWastes($payload['wastes'] ?? []);
        $categories = DanaCategory::query()->get()->keyBy('id');

        $availableByLot = $this->availableByLot($existing);
        $errors = DanaProductionValidation::validate($payload, $inputs, $outputs, $wastes, $availableByLot, $categories);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $inputs, $outputs, $wastes, $userId) {
            if ($existing) {
                $locked = DanaProductionBatch::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft batches can be edited.');
                }
            }

            $batch = $existing ?? new DanaProductionBatch;
            if (! $batch->exists) {
                $year = (int) date('Y', strtotime((string) $payload['batch_date']));
                $batch->number = $this->numbers->next('dana_production', 'DP', $year);
                $batch->created_by = $userId;
            }

            $totals = $this->totals($inputs, $outputs, $wastes);
            $batch->fill([
                'batch_date' => $payload['batch_date'],
                'hall_id' => $payload['hall_id'],
                'machine_id' => $payload['machine_id'] ?? null,
                'operator' => $this->resolveOperator($payload),
                'shift' => trim((string) ($payload['shift'] ?? '')),
                'total_input_kg' => $totals['total_input_kg'],
                'total_good_output_kg' => $totals['total_good_output_kg'],
                'total_waste_kg' => $totals['total_waste_kg'],
                'unaccounted_kg' => $totals['unaccounted_kg'],
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $batch->save();

            $batch->inputs()->delete();
            $batch->outputs()->delete();
            $batch->wastes()->delete();

            foreach ($inputs as $index => $line) {
                $batch->inputs()->create([...$line, 'line_order' => $index]);
            }
            foreach ($outputs as $index => $line) {
                $batch->outputs()->create([...$line, 'line_order' => $index]);
            }
            foreach ($wastes as $index => $line) {
                $batch->wastes()->create([...$line, 'line_order' => $index]);
            }

            return $batch->fresh(['inputs.rawLot.category', 'outputs.category', 'wastes.category', 'hall', 'machine']);
        });
    }

    public function post(int $batchId): DanaProductionBatch
    {
        $batch = DanaProductionBatch::query()
            ->with(['inputs.rawLot.category', 'outputs.category'])
            ->findOrFail($batchId);

        return $this->posting->post($batch);
    }

    public function cancel(int $batchId): DanaProductionBatch
    {
        $batch = DanaProductionBatch::query()->findOrFail($batchId);
        $this->assertNotLinkedToBags($batch);

        return $this->posting->cancel($batch);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function rawLotOptions(?DanaProductionBatch $existing = null): array
    {
        $keepIds = $existing?->inputs->pluck('raw_lot_id')->all() ?? [];

        $lots = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where(function ($q) use ($keepIds) {
                $q->where('available_kg', '>', MisMath::KG_EPS);
                if ($keepIds !== []) {
                    $q->orWhereIn('id', $keepIds);
                }
            })
            ->with(['category:id,name'])
            ->orderBy('id')
            ->get(['id', 'category_id', 'color', 'available_kg']);

        $groups = [];
        foreach ($lots as $lot) {
            $key = $this->rawGroupKey((int) $lot->category_id, (string) $lot->color);
            if (! isset($groups[$key])) {
                $groups[$key] = [
                    'key' => $key,
                    'categoryId' => (int) $lot->category_id,
                    'categoryName' => $lot->category?->name,
                    'color' => (string) $lot->color,
                    'availableKg' => 0.0,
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
     * @return array<string, mixed>
     */
    public function transformBatch(DanaProductionBatch $batch): array
    {
        $batch->loadMissing(['inputs.rawLot.category', 'outputs.category', 'wastes.category', 'hall', 'machine']);
        $totals = $this->unaccounted->danaTotals($batch);

        return [
            'id' => $batch->id,
            'number' => $batch->number,
            'date' => $batch->batch_date->format('Y-m-d'),
            'hallId' => $batch->hall_id,
            'hallName' => $batch->hall?->name,
            'machineId' => $batch->machine_id,
            'machineName' => $batch->machine?->name,
            'operator' => $batch->operator,
            'shift' => $batch->shift,
            'notes' => $batch->notes,
            'totalInputKg' => $totals['inputKg'],
            'totalGoodOutputKg' => $totals['goodKg'],
            'totalWasteKg' => $totals['wasteKg'],
            'unaccountedKg' => $totals['unaccountedKg'],
            'status' => $batch->status->value,
            'postedAt' => $batch->posted_at?->toIso8601String(),
            'inputs' => $batch->inputs->map(fn ($line) => [
                'id' => $line->id,
                'rawLotId' => $line->raw_lot_id,
                'qtyKg' => (float) $line->qty_kg,
                'categoryId' => $line->rawLot?->category_id,
                'color' => $line->rawLot?->color ?? '',
                'groupKey' => $this->rawGroupKey((int) ($line->rawLot?->category_id ?? 0), (string) ($line->rawLot?->color ?? '')),
                'lotLabel' => trim(($line->rawLot?->category?->name ?? 'Lot').' / '.($line->rawLot?->color ?? '')),
            ])->values()->all(),
            'outputs' => $batch->outputs->map(fn ($line) => [
                'id' => $line->id,
                'categoryId' => $line->category_id,
                'categoryName' => $line->category?->name,
                'color' => $line->color,
                'qtyKg' => (float) $line->qty_kg,
            ])->values()->all(),
            'wastes' => $batch->wastes->map(fn ($line) => [
                'id' => $line->id,
                'categoryId' => $line->category_id,
                'categoryName' => $line->category?->name,
                'qtyKg' => (float) $line->qty_kg,
                'note' => $line->note,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function transformListRow(DanaProductionBatch $batch): array
    {
        return [
            'id' => $batch->id,
            'number' => $batch->number,
            'batch_date' => $batch->batch_date->format('Y-m-d'),
            'operator' => $batch->operator,
            'total_input_kg' => (float) $batch->total_input_kg,
            'total_good_output_kg' => (float) $batch->total_good_output_kg,
            'total_waste_kg' => (float) $batch->total_waste_kg,
            'unaccounted_kg' => (float) $batch->unaccounted_kg,
            'status' => $batch->status->value,
            'hall' => $batch->hall ? ['id' => $batch->hall->id, 'name' => $batch->hall->name] : null,
            'machine' => $batch->machine ? ['id' => $batch->machine->id, 'name' => $batch->machine->name] : null,
        ];
    }

    /**
     * @return array<int, float>
     */
    private function availableByLot(?DanaProductionBatch $existing): array
    {
        $available = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->get(['id', 'available_kg'])
            ->mapWithKeys(fn (StockLot $lot) => [$lot->id => (float) $lot->available_kg])
            ->all();

        if ($existing && $existing->status === DocumentStatus::Posted) {
            foreach ($existing->inputs as $line) {
                $id = (int) $line->raw_lot_id;
                $available[$id] = ($available[$id] ?? 0) + (float) $line->qty_kg;
            }
        }

        return $available;
    }

    /**
     * @param  list<array<string, mixed>>  $inputs
     * @param  list<array<string, mixed>>  $outputs
     * @param  list<array<string, mixed>>  $wastes
     * @return array<string, string>
     */
    private function totals(array $inputs, array $outputs, array $wastes): array
    {
        $inputKg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $inputs)));
        $goodKg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $outputs)));
        $wasteKg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $wastes)));

        return [
            'total_input_kg' => MisMath::roundKg($inputKg),
            'total_good_output_kg' => MisMath::roundKg($goodKg),
            'total_waste_kg' => MisMath::roundKg($wasteKg),
            'unaccounted_kg' => UnaccountedKg::of($inputKg, $goodKg, $wasteKg),
        ];
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeInputs(mixed $lines, ?DanaProductionBatch $existing = null): array
    {
        $direct = [];
        $groups = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $qty = (float) ($line['qty_kg'] ?? 0);
            $rawLotId = (int) ($line['raw_lot_id'] ?? 0);
            $categoryId = (int) ($line['category_id'] ?? 0);
            $color = trim((string) ($line['color'] ?? ''));

            if ($qty <= 0 && $rawLotId === 0 && $categoryId === 0) {
                continue;
            }

            if ($categoryId > 0) {
                $key = $this->rawGroupKey($categoryId, $color);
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

            if ($rawLotId > 0) {
                $direct[] = [
                    'raw_lot_id' => $rawLotId,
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
    private function allocateGroupedInputs(array $groups, ?DanaProductionBatch $existing): array
    {
        $available = $this->availableLotsForGroups($existing);
        $out = [];

        foreach ($groups as $group) {
            $key = $this->rawGroupKey((int) $group['category_id'], (string) $group['color']);
            $remaining = (float) $group['qty_kg'];
            $lots = $available[$key] ?? [];
            $availableKg = array_sum(array_map(fn (array $lot) => (float) $lot['available'], $lots));

            if ($remaining - $availableKg > MisMath::KG_EPS) {
                throw new \InvalidArgumentException(
                    'Raw material consumption '.MisMath::roundKg($remaining).' KG exceeds available '.MisMath::roundKg($availableKg).' KG for this category and color.'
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
                    'raw_lot_id' => (int) $lot['id'],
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
    private function availableLotsForGroups(?DanaProductionBatch $existing): array
    {
        $availableByLot = $this->availableByLot($existing);
        $lots = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->orderBy('id')
            ->get(['id', 'category_id', 'color']);

        $grouped = [];
        foreach ($lots as $lot) {
            $qty = (float) ($availableByLot[$lot->id] ?? 0);
            if ($qty <= MisMath::KG_EPS) {
                continue;
            }
            $key = $this->rawGroupKey((int) $lot->category_id, (string) $lot->color);
            $grouped[$key][] = [
                'id' => (int) $lot->id,
                'available' => $qty,
            ];
        }

        return $grouped;
    }

    private function rawGroupKey(int $categoryId, string $color): string
    {
        return $categoryId.'|'.mb_strtolower(trim($color));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function resolveOperator(array $payload): string
    {
        $operatorId = (int) ($payload['operator_id'] ?? 0);
        if ($operatorId > 0) {
            $name = Person::query()->whereKey($operatorId)->value('name');
            if (is_string($name) && trim($name) !== '') {
                return trim($name);
            }
        }

        return trim((string) ($payload['operator'] ?? ''));
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeOutputs(mixed $lines): array
    {
        $out = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($qty <= 0 && empty($line['category_id'])) {
                continue;
            }
            $out[] = [
                'category_id' => (int) ($line['category_id'] ?? 0),
                'color' => trim((string) ($line['color'] ?? '')),
                'qty_kg' => MisMath::roundKg($qty),
            ];
        }

        return $out;
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeWastes(mixed $lines): array
    {
        $out = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($qty <= 0 && empty($line['category_id'])) {
                continue;
            }
            $out[] = [
                'category_id' => (int) ($line['category_id'] ?? 0),
                'qty_kg' => MisMath::roundKg($qty),
                'note' => trim((string) ($line['note'] ?? '')),
            ];
        }

        return $out;
    }

    private function assertNotLinkedToBags(DanaProductionBatch $batch): void
    {
        $lotIds = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('source_batch_id', (string) $batch->id)
            ->pluck('id');

        if ($lotIds->isEmpty()) {
            return;
        }

        $linked = BagProductionInput::query()
            ->whereIn('dana_lot_id', $lotIds)
            ->whereHas('batch', fn ($q) => $q->where('status', '!=', DocumentStatus::Cancelled->value))
            ->exists();

        if ($linked) {
            throw new \RuntimeException('Cancel related bag production batches before cancelling this Dana batch.');
        }
    }
}
