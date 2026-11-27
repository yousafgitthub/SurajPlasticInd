<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BagProductionInput extends Model
{
    protected $table = 'mis_bag_production_inputs';

    protected $fillable = ['legacy_id', 'batch_id', 'dana_lot_id', 'qty_kg', 'line_order'];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
        ];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(BagProductionBatch::class, 'batch_id');
    }

    public function danaLot(): BelongsTo
    {
        return $this->belongsTo(StockLot::class, 'dana_lot_id');
    }
}