<?php

namespace App\Support\Mis;

use App\Models\Mis\StockLot;
use Illuminate\Support\Carbon;

final class RawPlasticLotService
{
    /**
     * Find or create a raw plastic lot matching receipt posting identity keys.
     */
    public function findOrCreateRawLot(
        int $personId,
        string $sourceReceiptId,
        int $categoryId,
        string $color,
        string $sortedState,
        float $avgRate,
        Carbon $at,
    ): StockLot {
        $keys = [
            'stock_kind' => 'raw_plastic',
            'person_id' => $personId,
            'source_receipt_id' => $sourceReceiptId,
            'category_id' => $categoryId,
            'color' => $color,
            'sorted_state' => $sortedState,
        ];

        return StockLot::query()->lockForUpdate()->firstOrCreate(
            ['lot_identity' => StockLotIdentity::hash($keys)],
            $keys + [
                'available_kg' => 0,
                'avg_rate' => MisMath::roundMoney($avgRate),
                'last_movement_at' => $at,
            ],
        );
    }
}