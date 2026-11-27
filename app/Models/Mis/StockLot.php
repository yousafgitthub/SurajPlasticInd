<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockLot extends Model
{
    protected $table = 'mis_stock_lots';

    protected $fillable = [
        'legacy_id', 'stock_kind', 'person_id', 'category_id', 'color', 'sorted_state',
        'dana_source', 'product_id', 'waste_type_id', 'available_kg', 'produced_kg',
        'sold_kg', 'adjusted_kg', 'avg_rate', 'source_receipt_id', 'source_batch_id',
        'hall_id', 'last_movement_at',
    ];

    protected function casts(): array
    {
        return [
            'available_kg' => 'decimal:3',
            'produced_kg' => 'decimal:3',
            'sold_kg' => 'decimal:3',
            'adjusted_kg' => 'decimal:3',
            'avg_rate' => 'decimal:4',
            'last_movement_at' => 'datetime',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MaterialCategory::class, 'category_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(BagProduct::class, 'product_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class, 'lot_id');
    }
}