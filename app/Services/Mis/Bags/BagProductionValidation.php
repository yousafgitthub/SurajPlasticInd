<?php

namespace App\Services\Mis\Bags;

use App\Models\Mis\BagProduct;
use App\Support\Mis\MisMath;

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
        $wasteKg = (float) ($header['waste_kg'] ?? 0);
        if (! ($finishedKg > 0)) {
            $errors[] = 'Finished production KG must be greater than 0.';
        }
        if ($wasteKg < 0) {
            $errors[] = 'Waste KG cannot be negative.';
        }

        $lotUsage = [];
        foreach ($inputs as $index => $line) {
            $n = $index + 1;
            if (empty($line['dana_lot_id'])) {
                $errors[] = "Input {$n}: select a Dana lot.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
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

        $totalDanaKg = array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $inputs));
        $finished = (float) MisMath::roundKg($finishedKg);
        $waste = (float) MisMath::roundKg($wasteKg);
        $dana = (float) MisMath::roundKg($totalDanaKg);
        if ($finished + $waste - $dana > MisMath::KG_EPS) {
            $errors[] = 'Finished ('.MisMath::roundKg($finished).' KG) + waste ('.MisMath::roundKg($waste).' KG) exceeds Dana consumed ('.MisMath::roundKg($dana).' KG).';
        }

        return $errors;
    }
}
