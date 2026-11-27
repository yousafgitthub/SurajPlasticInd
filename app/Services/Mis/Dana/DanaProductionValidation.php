<?php

namespace App\Services\Mis\Dana;

use App\Models\Mis\DanaCategory;
use App\Support\Mis\MisMath;
use Illuminate\Support\Collection;

final class DanaProductionValidation
{
    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $inputs
     * @param  list<array<string, mixed>>  $outputs
     * @param  list<array<string, mixed>>  $wastes
     * @param  array<int, float>  $availableByLot
     * @param  Collection<int, DanaCategory>  $categories
     * @return list<string>
     */
    public static function validate(
        array $header,
        array $inputs,
        array $outputs,
        array $wastes,
        array $availableByLot,
        Collection $categories,
    ): array {
        $errors = [];

        if (empty($header['batch_date'])) {
            $errors[] = 'Production date is required.';
        }
        if (empty($header['hall_id'])) {
            $errors[] = 'Select a hall.';
        }
        if (empty($header['machine_id'])) {
            $errors[] = 'Select a machine.';
        }
        if (trim((string) ($header['operator'] ?? '')) === '') {
            $errors[] = 'Operator is required.';
        }
        if ($inputs === []) {
            $errors[] = 'Add at least one raw plastic input line.';
        }

        $lotUsage = [];
        foreach ($inputs as $index => $line) {
            $n = $index + 1;
            if (empty($line['raw_lot_id'])) {
                $errors[] = "Input {$n}: select a raw plastic lot.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                $errors[] = "Input {$n}: quantity must be greater than 0 KG.";
            }
            $lotId = (int) ($line['raw_lot_id'] ?? 0);
            if ($lotId > 0) {
                $lotUsage[$lotId] = ($lotUsage[$lotId] ?? 0) + (float) $line['qty_kg'];
            }
        }

        foreach ($lotUsage as $lotId => $qty) {
            $available = $availableByLot[$lotId] ?? 0;
            if ($qty - $available > MisMath::KG_EPS) {
                $errors[] = 'Raw lot consumption '.MisMath::roundKg($qty).' KG exceeds available '.MisMath::roundKg($available).' KG.';
            }
        }

        if ($outputs === [] && $wastes === []) {
            $errors[] = 'Record at least one good Dana output or scrap line.';
        }

        foreach ($outputs as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category) {
                $errors[] = "Output {$n}: choose a Dana category.";
            } elseif (! $category->creates_dana_stock || $category->kind === 'scrap') {
                $errors[] = "Output {$n}: use scrap lines for scrap/waste — not good Dana outputs.";
            }
            if (trim((string) ($line['color'] ?? '')) === '') {
                $errors[] = "Output {$n}: color is required.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                $errors[] = "Output {$n}: quantity must be greater than 0 KG.";
            }
        }

        foreach ($wastes as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category) {
                $errors[] = "Waste {$n}: choose a scrap category.";
            } elseif ($category->kind !== 'scrap') {
                $errors[] = "Waste {$n}: Self-Waste Dana is good output, not scrap. Use output lines.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                $errors[] = "Waste {$n}: quantity must be greater than 0 KG.";
            }
        }

        $inputKg = array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $inputs));
        $goodKg = array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $outputs));
        $wasteKg = array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $wastes));
        if ($goodKg + $wasteKg - $inputKg > MisMath::KG_EPS) {
            $errors[] = 'Good Dana ('.MisMath::roundKg($goodKg).' KG) + scrap ('.MisMath::roundKg($wasteKg).' KG) exceeds input ('.MisMath::roundKg($inputKg).' KG).';
        }

        return $errors;
    }
}
