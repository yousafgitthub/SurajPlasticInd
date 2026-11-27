<?php

namespace App\Services\Mis\Sales;

use App\Models\Mis\Person;
use App\Support\Mis\MisMath;

final class SalesInvoiceValidation
{
    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $lines
     * @param  array<int, float>  $availableByProduct
     * @return list<string>
     */
    public static function validate(array $header, array $lines, array $availableByProduct, ?Person $person): array
    {
        $errors = self::validateHeaderAndLines($header, $lines, $person);

        $received = (float) ($header['received_amount'] ?? 0);
        if ($received < 0) {
            $errors[] = 'Received amount cannot be negative.';
        }

        $subtotal = array_sum(array_map(fn ($line) => (float) $line['amount'], $lines));
        $discount = max((float) ($header['discount'] ?? 0), 0);
        $total = (float) MisMath::roundMoney(max($subtotal - $discount, 0));
        if ($received - $total > MisMath::KG_EPS) {
            $errors[] = 'Received amount cannot exceed invoice total.';
        }

        $usage = [];
        foreach ($lines as $line) {
            $productId = (int) ($line['product_id'] ?? 0);
            if ($productId > 0) {
                $usage[$productId] = ($usage[$productId] ?? 0) + (float) $line['qty_kg'];
            }
        }
        foreach ($usage as $productId => $qty) {
            $available = $availableByProduct[$productId] ?? 0;
            if ($qty - $available > MisMath::KG_EPS) {
                $errors[] = 'Finished stock for a product is short: need '.MisMath::roundKg($qty).' KG, available '.MisMath::roundKg($available).' KG.';
            }
        }

        return $errors;
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $lines
     * @return list<string>
     */
    public static function validateOrder(array $header, array $lines, ?Person $person): array
    {
        return self::validateHeaderAndLines($header, $lines, $person);
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $lines
     * @return list<string>
     */
    private static function validateHeaderAndLines(array $header, array $lines, ?Person $person): array
    {
        $errors = [];
        $date = $header['invoice_date'] ?? $header['order_date'] ?? null;
        if (empty($date)) {
            $errors[] = 'Date is required.';
        }
        if (empty($header['person_id'])) {
            $errors[] = 'Select a customer.';
        } elseif (! $person) {
            $errors[] = 'Selected person is not configured.';
        } elseif (! $person->hasRole('customer')) {
            $errors[] = 'Selected person needs the Customer role.';
        }
        if ($lines === []) {
            $errors[] = 'Add at least one product line.';
        }
        $discount = (float) ($header['discount'] ?? 0);
        if ($discount < 0) {
            $errors[] = 'Discount cannot be negative.';
        }
        $subtotal = array_sum(array_map(fn ($line) => (float) $line['amount'], $lines));
        if ($discount - $subtotal > MisMath::KG_EPS) {
            $errors[] = 'Discount cannot exceed subtotal.';
        }

        foreach ($lines as $index => $line) {
            $n = $index + 1;
            if (empty($line['product_id'])) {
                $errors[] = "Line {$n}: choose a product.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                $errors[] = "Line {$n}: quantity must be greater than 0 KG.";
            }
            if ((float) ($line['rate_per_kg'] ?? 0) < 0) {
                $errors[] = "Line {$n}: rate cannot be negative.";
            }
        }

        return $errors;
    }
}
