<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlasticReceiptLine extends Model
{
    protected $table = 'mis_plastic_receipt_lines';

    protected $fillable = [
        'receipt_id', 'category_id', 'color_id', 'color', 'qty_kg', 'rate_per_kg',
        'amount', 'sorted_state', 'line_order',
    ];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
            'rate_per_kg' => 'decimal:4',
            'amount' => 'decimal:2',
        ];
    }

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(PlasticReceipt::class, 'receipt_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MaterialCategory::class, 'category_id');
    }

    public function materialColor(): BelongsTo
    {
        return $this->belongsTo(MaterialColor::class, 'color_id');
    }
}