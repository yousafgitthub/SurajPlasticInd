<?php

namespace App\Support\Mis;

use App\Models\Mis\StockLot;
use Illuminate\Support\Carbon;

final class FinishedLotService
{
    public function findOrCreate(int $productId, Carbon $at): StockLot
    {
        $keys = [
            'stock_kind' => 'finished',
            'product_id' => $productId,
        ];

        return StockLot::query()->lockForUpdate()->firstOrCreate(
            ['lot_identity' => StockLotIdentity::hash($keys)],
            $keys + [
                'available_kg' => 0,
                'produced_kg' => 0,
                'sold_kg' => 0,
                'adjusted_kg' => 0,
                'avg_rate' => 0,
                'last_movement_at' => $at,
            ],
        );
    }
}
