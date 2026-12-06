<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DanaPurchaseLine extends Model
{
    protected $table = 'mis_dana_purchase_lines';

    protected $fillable = [
        'purchase_id', 'category_id', 'color', 'qty_bags', 'qty_kg', 'rate_per_kg', 'amount', 'line_order',
    ];

    protected function casts(): array
    {
        return [
            'qty_bags' => 'integer',
            'qty_kg' => 'decimal:3',
            'rate_per_kg' => 'decimal:4',
            'amount' => 'decimal:2',
        ];
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(DanaPurchase::class, 'purchase_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(DanaCategory::class, 'category_id');
    }
}