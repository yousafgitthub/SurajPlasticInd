<?php

namespace App\Services\Mis\Bags;

use App\Models\Mis\BagProduct;
use App\Support\Mis\MisMath;
use App\Support\Mis\UnaccountedKg;

final class BagProductionValidation
{
    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $inputs
     * @param  array<int, float>  $availableByLot
     * @return list<string>
     */
    public static function validate(array $header, array $inputs, array $availableByLot, ?BagProduct $product): array
    {
        $errors = [];

        if (empty($header['batch_date'])) {
            $errors[] = 'Production date is required.';
        }
        if (empty($header['product_id'])) {
            $errors[] = 'Select a product.';
        } elseif (! $product) {
            $errors[] = 'Selected product is not configured.';
        } elseif (! $product->is_active) {
            $errors[] = 'Selected product is inactive.';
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
            $errors[] = 'Add at least one Dana material input.';
        }

        $finishedKg = (float) ($header['finished_kg'] ?? 0);
        if ($finishedKg < 0) {
            $errors[] = 'Finished production KG cannot be negative.';
        } elseif (! ($finishedKg > 0)) {
            $errors[] = 'Finished production KG must be greater than 0.';
        }

        $lotUsage = [];
        foreach ($inputs as $index => $line) {
            $n = $index + 1;
            if (empty($line['dana_lot_id'])) {
                $errors[] = "Input {$n}: select a Dana lot.";
            }
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($qty < 0) {
                $errors[] = "Input {$n}: consumed KG cannot be negative.";
            } elseif ($qty <= 0) {
                $errors[] = "Input {$n}: consumed KG must be greater than 0.";
            }
            $lotId = (int) ($line['dana_lot_id'] ?? 0);
            if ($lotId > 0) {
                $lotUsage[$lotId] = ($lotUsage[$lotId] ?? 0) + (float) $line['qty_kg'];
            }
        }

        foreach ($lotUsage as $lotId => $qty) {
            $available = $availableByLot[$lotId] ?? 0;
            if ($qty - $available > MisMath::KG_EPS) {
                $errors[] = 'Dana lot consumption '.MisMath::roundKg($qty).' KG exceeds available '.MisMath::roundKg($available).' KG.';
            }
        }

        return $errors;
    }

    /**
     * Factory bag totals. Finished KG is entered; waste and difference are derived.
     *
     * Production difference = finished − Dana consumed.
     * Production waste = max(0, Dana consumed − finished). Surplus finished is valid.
     *
     * @return array{total_dana_kg: string, finished_kg: string, waste_kg: string, difference_kg: string, unaccounted_kg: string}
     */
    public static function metrics(float $danaKg, float $finishedKg): array
    {
        $dana = (float) MisMath::roundKg($danaKg);
        $finished = (float) MisMath::roundKg($finishedKg);
        $waste = (float) MisMath::roundKg(max(0, $dana - $finished));
        $difference = (float) MisMath::roundKg($finished - $dana);

        return [
            'total_dana_kg' => MisMath::roundKg($dana),
            'finished_kg' => MisMath::roundKg($finished),
            'waste_kg' => MisMath::roundKg($waste),
            'difference_kg' => MisMath::roundKg($difference),
            'unaccounted_kg' => UnaccountedKg::of($dana, $finished, $waste),
        ];
    }
}
