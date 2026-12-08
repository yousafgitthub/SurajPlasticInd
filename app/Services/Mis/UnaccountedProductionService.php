<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Support\Mis\MisMath;
use App\Support\Mis\ReportFilters;
use App\Support\Mis\UnaccountedKg;
use Illuminate\Support\Facades\DB;

final class UnaccountedProductionService
{
    /**
     * @return array<string, mixed>|null
     */
    public function danaForDate(string $date): ?array
    {
        $posted = DocumentStatus::Posted->value;
        $batches = DanaProductionBatch::query()
            ->with(['inputs', 'outputs.category', 'wastes'])
            ->where('status', $posted)
            ->whereDate('batch_date', $date)
            ->orderBy('id')
            ->get();

        if ($batches->isEmpty()) {
            return null;
        }

        $inputKg = 0.0;
        $goodKg = 0.0;
        $wasteKg = 0.0;
        $unaccountedKg = 0.0;

        foreach ($batches as $batch) {
            $row = $this->danaTotals($batch);
            $inputKg += $row['inputKg'];
            $goodKg += $row['goodKg'];
            $wasteKg += $row['wasteKg'];
            $unaccountedKg += $row['unaccountedKg'];
        }

        $lines = DB::table('mis_dana_production_outputs as o')
            ->join('mis_dana_production_batches as b', 'b.id', '=', 'o.batch_id')
            ->join('mis_dana_categories as c', 'c.id', '=', 'o.category_id')
            ->where('b.status', $posted)
            ->whereDate('b.batch_date', $date)
            ->groupBy('c.id', 'c.name')
            ->orderBy('c.name')
            ->selectRaw('c.id, c.name as label, COALESCE(SUM(o.qty_kg), 0) as kg')
            ->get()
            ->map(fn ($row) => [
                'id' => 'cat-'.$row->id,
                'label' => (string) $row->label,
                'kg' => $this->kg($row->kg),
            ])
            ->all();

        return [
            'inputKg' => $this->kg($inputKg),
            'goodOutputKg' => $this->kg($goodKg),
            'wasteKg' => $this->kg($wasteKg),
            'unaccountedKg' => $this->kg($unaccountedKg),
            'batchCount' => $batches->count(),
            'lines' => $lines,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function bagsForDate(string $date): ?array
    {
        $batches = BagProductionBatch::query()
            ->with('inputs')
            ->where('status', DocumentStatus::Posted)
            ->whereDate('batch_date', $date)
            ->orderBy('id')
            ->get();

        if ($batches->isEmpty()) {
            return null;
        }

        $danaKg = 0.0;
        $finishedKg = 0.0;
        $wasteKg = 0.0;
        $unaccountedKg = 0.0;

        foreach ($batches as $batch) {
            $row = $this->bagTotals($batch);
            $danaKg += $row['danaKg'];
            $finishedKg += $row['finishedKg'];
            $wasteKg += $row['wasteKg'];
            $unaccountedKg += $row['unaccountedKg'];
        }

        return [
            'danaKg' => $this->kg($danaKg),
            'finishedKg' => $this->kg($finishedKg),
            'wasteKg' => $this->kg($wasteKg),
            'differenceKg' => $this->kg($finishedKg - $danaKg),
            'unaccountedKg' => $this->kg($unaccountedKg),
            'batchCount' => $batches->count(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{batches: list<array<string, mixed>>, formula: string}
     */
    public function danaReport(array $filters = []): array
    {
        $query = DanaProductionBatch::query()
            ->with(['hall:id,name', 'machine:id,name', 'inputs', 'outputs.category', 'wastes'])
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($query, 'batch_date', $filters);
        $batches = $query
            ->orderByDesc('batch_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (DanaProductionBatch $batch) {
                $totals = $this->danaTotals($batch);
                $whiteKg = 0.0;
                $colorfulKg = 0.0;
                $selfWasteKg = 0.0;

                foreach ($batch->outputs as $output) {
                    $qty = (float) $output->qty_kg;
                    $kind = (string) ($output->category?->kind ?? '');
                    $color = mb_strtolower((string) $output->color);
                    if ($kind === 'self_waste') {
                        $selfWasteKg += $qty;
                    } elseif (str_contains($color, 'color')) {
                        $colorfulKg += $qty;
                    } else {
                        $whiteKg += $qty;
                    }
                }

                return [
                    'id' => $batch->id,
                    'date' => $batch->batch_date->format('Y-m-d'),
                    'number' => $batch->number,
                    'hallName' => $batch->hall?->name ?? '—',
                    'machineName' => $batch->machine?->name ?? '—',
                    'operator' => $batch->operator ?: '—',
                    'totalInputKg' => $totals['inputKg'],
                    'totalGoodOutputKg' => $totals['goodKg'],
                    'totalWasteKg' => $totals['wasteKg'],
                    'unaccountedKg' => $totals['unaccountedKg'],
                    'whiteKg' => $this->kg($whiteKg),
                    'colorfulKg' => $this->kg($colorfulKg),
                    'selfWasteKg' => $this->kg($selfWasteKg),
                    'href' => '/dana/production/'.$batch->id,
                ];
            })
            ->values()
            ->all();

        return [
            'batches' => $batches,
            'formula' => 'Posted Dana unaccounted KG = input KG − good Dana KG − scrap KG. Self-Waste Dana is good output. Scrap is not unaccounted. Purchases, sales, expenses, and payments are not included.',
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{batches: list<array<string, mixed>>, formula: string}
     */
    public function bagReport(array $filters = []): array
    {
        $query = BagProductionBatch::query()
            ->with([
                'product:id,name',
                'hall:id,name',
                'machine:id,name',
                'inputs.danaLot',
            ])
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($query, 'batch_date', $filters);
        if (! empty($filters['product_id'])) {
            $query->where('product_id', $filters['product_id']);
        }
        $rows = $query
            ->orderByDesc('batch_date')
            ->orderByDesc('id')
            ->get();

        $categoryNames = DanaCategory::query()
            ->whereIn(
                'id',
                $rows->flatMap(fn (BagProductionBatch $batch) => $batch->inputs->map(fn ($input) => $input->danaLot?->category_id))->filter()->unique()->all(),
            )
            ->pluck('name', 'id');

        $batches = $rows
            ->map(function (BagProductionBatch $batch) use ($categoryNames) {
                $totals = $this->bagTotals($batch);
                $danaRows = [];
                foreach ($batch->inputs as $input) {
                    $lot = $input->danaLot;
                    $categoryId = (int) ($lot?->category_id ?? 0);
                    $type = $categoryNames->get($categoryId, 'Dana');
                    $color = $lot?->color ?: '—';
                    $key = $categoryId.'|'.$color;
                    $danaRows[$key] = [
                        'key' => $key,
                        'type' => $type,
                        'color' => $color,
                        'kg' => ($danaRows[$key]['kg'] ?? 0) + (float) $input->qty_kg,
                    ];
                }

                return [
                    'id' => $batch->id,
                    'date' => $batch->batch_date->format('Y-m-d'),
                    'number' => $batch->number,
                    'productName' => $batch->product?->name ?? '—',
                    'hallName' => $batch->hall?->name ?? '—',
                    'machineName' => $batch->machine?->name ?? '—',
                    'operator' => $batch->operator ?: '—',
                    'totalDanaKg' => $totals['danaKg'],
                    'finishedKg' => $totals['finishedKg'],
                    'wasteKg' => $totals['wasteKg'],
                    'differenceKg' => $totals['differenceKg'],
                    'unaccountedKg' => $totals['unaccountedKg'],
                    'danaKeys' => array_values(array_map(
                        fn (array $row) => [...$row, 'kg' => $this->kg($row['kg'])],
                        $danaRows,
                    )),
                    'href' => '/bags/production/'.$batch->id,
                ];
            })
            ->values()
            ->all();

        return [
            'batches' => $batches,
            'formula' => 'Production difference = finished bags KG − Dana consumed KG. Production waste = max(0, Dana consumed KG − finished bags KG). Finished output may exceed Dana consumed. Waste is recorded on the batch only.',
        ];
    }

    /**
     * @return array{inputKg: float, goodKg: float, wasteKg: float, unaccountedKg: float}
     */
    public function danaTotals(DanaProductionBatch $batch): array
    {
        $hasLines = $batch->relationLoaded('inputs')
            ? ($batch->inputs->isNotEmpty() || $batch->outputs->isNotEmpty() || $batch->wastes->isNotEmpty())
            : ($batch->inputs()->exists() || $batch->outputs()->exists() || $batch->wastes()->exists());

        if (! $hasLines) {
            return [
                'inputKg' => $this->kg($batch->total_input_kg),
                'goodKg' => $this->kg($batch->total_good_output_kg),
                'wasteKg' => $this->kg($batch->total_waste_kg),
                'unaccountedKg' => $this->kg($batch->unaccounted_kg),
            ];
        }

        $batch->loadMissing(['inputs', 'outputs', 'wastes']);
        $inputKg = (float) $batch->inputs->sum('qty_kg');
        $goodKg = (float) $batch->outputs->sum('qty_kg');
        $wasteKg = (float) $batch->wastes->sum('qty_kg');

        return [
            'inputKg' => $this->kg($inputKg),
            'goodKg' => $this->kg($goodKg),
            'wasteKg' => $this->kg($wasteKg),
            'unaccountedKg' => (float) UnaccountedKg::of($inputKg, $goodKg, $wasteKg),
        ];
    }

    /**
     * @return array{danaKg: float, finishedKg: float, wasteKg: float, differenceKg: float, unaccountedKg: float}
     */
    public function bagTotals(BagProductionBatch $batch): array
    {
        $hasLines = $batch->relationLoaded('inputs')
            ? $batch->inputs->isNotEmpty()
            : $batch->inputs()->exists();

        if (! $hasLines) {
            $danaKg = $this->kg($batch->total_dana_kg);
            $finishedKg = $this->kg($batch->finished_kg);

            return [
                'danaKg' => $danaKg,
                'finishedKg' => $finishedKg,
                'wasteKg' => $this->kg($batch->waste_kg),
                'differenceKg' => $this->kg($finishedKg - $danaKg),
                'unaccountedKg' => $this->kg($batch->unaccounted_kg),
            ];
        }

        $batch->loadMissing('inputs');
        $danaKg = (float) $batch->inputs->sum('qty_kg');
        $finishedKg = (float) $batch->finished_kg;
        $wasteKg = (float) $batch->waste_kg;

        return [
            'danaKg' => $this->kg($danaKg),
            'finishedKg' => $this->kg($finishedKg),
            'wasteKg' => $this->kg($wasteKg),
            'differenceKg' => $this->kg($finishedKg - $danaKg),
            'unaccountedKg' => (float) UnaccountedKg::of($danaKg, $finishedKg, $wasteKg),
        ];
    }

    private function kg(mixed $value): float
    {
        return (float) MisMath::roundKg((float) ($value ?? 0));
    }
}
