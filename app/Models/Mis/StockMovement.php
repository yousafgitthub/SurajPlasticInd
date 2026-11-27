<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    protected $table = 'mis_stock_movements';

    protected $fillable = [
        'legacy_id', 'lot_id', 'movement_type', 'qty_kg', 'occurred_at',
        'reference_type', 'reference_id', 'note',
    ];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
            'occurred_at' => 'datetime',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(StockLot::class, 'lot_id');
    }
}