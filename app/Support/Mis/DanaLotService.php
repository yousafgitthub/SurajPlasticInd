<?php

namespace App\Support\Mis;

use App\Models\Mis\StockLot;
use Illuminate\Support\Carbon;

final class DanaLotService
{
    public function findOrCreate(
        int $categoryId,
        string $color,
        string $danaSource,
        ?string $sourceRef,
        ?int $personId,
        ?int $hallId,
        float $avgRate,
        Carbon $at,
    ): StockLot {
        $keys = [
            'stock_kind' => 'dana',
            'category_id' => $categoryId,
            'color' => $color,
            'dana_source' => $danaSource,
            'source_batch_id' => $sourceRef,
            'person_id' => $personId,
            'hall_id' => $hallId,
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