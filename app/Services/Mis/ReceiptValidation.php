<?php

namespace App\Services\Mis;

use App\Support\Mis\MisMath;

final class ReceiptValidation
{
    /**
     * @param  array<int, array{category_id: int, color: string, qty_kg: float, rate_per_kg: float}>  $lines
     * @return array<int, string>
     */
    public static function validate(array $header, array $lines): array
    {
        $errors = [];
        if (empty($header['receipt_date'])) {
            $errors[] = 'Receipt date is required.';
        }
        if (empty($header['person_id'])) {
            $errors[] = 'Select a supplier / person.';
        }
        $paid = (float) ($header['paid_amount'] ?? 0);
        $totalAmount = self::sumLines($lines)['total_amount'];
        if ($paid < 0) {
            $errors[] = 'Paid amount cannot be negative.';
        }
        if ($paid - $totalAmount > MisMath::KG_EPS) {
            $errors[] = 'Paid amount cannot exceed total material amount.';
        }
        if ($lines === []) {
            $errors[] = 'Add at least one material line.';
        }
        foreach ($lines as $index => $line) {
            $n = $index + 1;
            if (empty($line['category_id'])) {
                $errors[] = "Line {$n}: choose a material category.";
            }
            if (trim((string) ($line['color'] ?? '')) === '') {
                $errors[] = "Line {$n}: color is required.";
            }
            if (! ((float) $line['qty_kg'] > 0)) {
                $errors[] = "Line {$n}: quantity must be greater than 0 KG.";
            }
            if ((float) ($line['rate_per_kg'] ?? 0) < 0) {
                $errors[] = "Line {$n}: rate cannot be negative.";
            }
        }

        return $errors;
    }

    /**
     * @param  array<int, array{qty_kg: float, rate_per_kg: float}>  $lines
     * @return array{total_kg: float, total_amount: float}
     */
    public static function sumLines(array $lines): array
    {
        $totalKg = 0.0;
        $totalAmount = 0.0;
        foreach ($lines as $line) {
            $totalKg += (float) $line['qty_kg'];
            $totalAmount += (float) MisMath::lineAmount((float) $line['qty_kg'], (float) $line['rate_per_kg']);
        }

        return [
            'total_kg' => (float) MisMath::roundKg($totalKg),
            'total_amount' => (float) MisMath::roundMoney($totalAmount),
        ];
    }
}