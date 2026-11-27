<?php

namespace App\Services\Mis;

use App\Models\Mis\MaterialCategory;
use App\Support\Mis\MisMath;

final class SortingValidation
{
    /**
     * @param  array<int, array{category_id: int, color: string, qty_kg: float}>  $outputs
     * @return array<int, string>
     */
    public static function validate(array $header, array $outputs, float $availableKg): array
    {
        $errors = [];
        if (empty($header['batch_date'])) {
            $errors[] = 'Sorting date is required.';
        }
        if (empty($header['source_lot_id'])) {
            $errors[] = 'Select a source unsorted lot.';
        }
        $inputKg = (float) ($header['input_kg'] ?? 0);
        $remainder = (float) ($header['unsorted_remainder_kg'] ?? 0);
        if (! ($inputKg > 0)) {
            $errors[] = 'Input quantity must be greater than 0 KG.';
        }
        if ($inputKg - $availableKg > MisMath::KG_EPS) {
            $errors[] = "Input {$inputKg} KG exceeds available {$availableKg} KG on the source lot.";
        }
        if ($remainder < 0) {
            $errors[] = 'Unsorted remainder cannot be negative.';
        }
        if ($outputs === [] && $remainder <= 0) {
            $errors[] = 'Add classified outputs or keep unsorted remainder.';
        }

        $categoryIds = collect($outputs)->pluck('category_id')->unique()->filter();
        $categories = MaterialCategory::query()->whereIn('id', $categoryIds)->get()->keyBy('id');

        foreach ($outputs as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category) {
                $errors[] = "Output {$n}: choose a material category.";
            } elseif ($category->is_unsorted_bucket) {
                $errors[] = "Output {$n}: use the unsorted remainder field for unsorted material.";
            }
            if (trim((string) ($line['color'] ?? '')) === '') {
                $errors[] = "Output {$n}: color is required.";
            }
            if (! ((float) ($line['qty_kg'] ?? 0) > 0)) {
                $errors[] = "Output {$n}: quantity must be greater than 0 KG.";
            }
        }

        $classified = 0.0;
        foreach ($outputs as $line) {
            $classified += (float) $line['qty_kg'];
        }
        $classified = (float) MisMath::roundKg($classified);
        $accounted = (float) MisMath::roundKg($classified + $remainder);
        $gap = (float) MisMath::roundKg($accounted - $inputKg);
        if (abs($gap) > MisMath::KG_EPS) {
            $errors[] = "Outputs ({$classified} KG) + unsorted remainder ({$remainder} KG) = {$accounted} KG, but input is {$inputKg} KG. Difference {$gap} KG is not allowed.";
        }

        return $errors;
    }
}