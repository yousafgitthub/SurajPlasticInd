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
     * @param  array<string, float>  $availableDanaByKey  categoryId|color => available kg
     * @return list<string>
     */
    public static function validate(
        array $header,
        array $lines,
        array $availableByProduct,
        ?Person $person,
        array $availableDanaByKey = [],
    ): array {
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

        $bagUsage = [];
        $danaUsage = [];
        foreach ($lines as $line) {
            $type = (string) ($line['line_type'] ?? 'bag');
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($type === 'dana') {
                $key = self::danaKey((int) ($line['dana_category_id'] ?? 0), (string) ($line['color'] ?? ''));
                $danaUsage[$key] = ($danaUsage[$key] ?? 0) + $qty;
            } else {
                $productId = (int) ($line['product_id'] ?? 0);
                if ($productId > 0) {
                    $bagUsage[$productId] = ($bagUsage[$productId] ?? 0) + $qty;
                }
            }
        }

        foreach ($bagUsage as $productId => $qty) {
            $available = $availableByProduct[$productId] ?? 0;
            if ($qty - $available > MisMath::KG_EPS) {
                $errors[] = 'Finished stock for a product is short: need '.MisMath::roundKg($qty).' KG, available '.MisMath::roundKg($available).' KG.';
            }
        }

        foreach ($danaUsage as $key => $qty) {
            $available = $availableDanaByKey[$key] ?? 0;
            if ($qty - $available > MisMath::KG_EPS) {
                $errors[] = 'Dana stock is short: need '.MisMath::roundKg($qty).' KG, available '.MisMath::roundKg($available).' KG.';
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
            $type = (string) ($line['line_type'] ?? 'bag');
            if (! in_array($type, ['bag', 'dana'], true)) {
                $errors[] = "Line {$n}: product type must be Finished Bags or Dana.";
            }
            if ($type === 'dana') {
                if (empty($line['dana_category_id'])) {
                    $errors[] = "Line {$n}: choose a Dana type.";
                }
                if (trim((string) ($line['color'] ?? '')) === '') {
                    $errors[] = "Line {$n}: choose a Dana color.";
                }
                if (! empty($line['product_id'])) {
                    $errors[] = "Line {$n}: Dana lines cannot use a finished bag product.";
                }
            } else {
                if (empty($line['product_id'])) {
                    $errors[] = "Line {$n}: choose a finished bag product.";
                }
                if (! empty($line['dana_category_id']) || trim((string) ($line['color'] ?? '')) !== '') {
                    $errors[] = "Line {$n}: finished bag lines cannot carry Dana identity.";
                }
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

    public static function danaKey(int $categoryId, string $color): string
    {
        return $categoryId.'|'.mb_strtolower(trim($color));
    }
}
