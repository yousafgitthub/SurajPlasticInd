<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DanaProductionInput extends Model
{
    protected $table = 'mis_dana_production_inputs';

    protected $fillable = ['legacy_id', 'batch_id', 'raw_lot_id', 'qty_kg', 'line_order'];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
        ];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(DanaProductionBatch::class, 'batch_id');
    }

    public function rawLot(): BelongsTo
    {
        return $this->belongsTo(StockLot::class, 'raw_lot_id');
    }
}