<?php

namespace App\Support\Mis;

use App\Models\Mis\StockLot;

final class StockLotIdentity
{
    /**
     * @param  array<string, mixed>  $keys
     */
    public static function hash(array $keys): string
    {
        $normalized = [
            'stock_kind' => (string) ($keys['stock_kind'] ?? ''),
            'person_id' => (string) ($keys['person_id'] ?? ''),
            'category_id' => (string) ($keys['category_id'] ?? ''),
            'color' => (string) ($keys['color'] ?? ''),
            'sorted_state' => (string) ($keys['sorted_state'] ?? ''),
            'dana_source' => (string) ($keys['dana_source'] ?? ''),
            'product_id' => (string) ($keys['product_id'] ?? ''),
            'source_receipt_id' => (string) ($keys['source_receipt_id'] ?? ''),
            'source_batch_id' => (string) ($keys['source_batch_id'] ?? ''),
            'hall_id' => (string) ($keys['hall_id'] ?? ''),
        ];

        return hash('sha256', json_encode($normalized, JSON_UNESCAPED_UNICODE));
    }

    public static function fromLot(StockLot $lot): string
    {
        return self::hash([
            'stock_kind' => $lot->stock_kind,
            'person_id' => $lot->person_id,
            'category_id' => $lot->category_id,
            'color' => $lot->color,
            'sorted_state' => $lot->sorted_state,
            'dana_source' => $lot->dana_source,
            'product_id' => $lot->product_id,
            'source_receipt_id' => $lot->source_receipt_id,
            'source_batch_id' => $lot->source_batch_id,
            'hall_id' => $lot->hall_id,
        ]);
    }
}
