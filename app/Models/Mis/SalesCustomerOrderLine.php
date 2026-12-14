<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SalesCustomerOrderLine extends Model
{
    protected $table = 'mis_sales_customer_order_lines';

    protected $fillable = [
        'order_id',
        'line_type',
        'product_id',
        'dana_category_id',
        'color',
        'qty_kg',
        'invoiced_kg',
        'rate_per_kg',
        'amount',
        'line_order',
    ];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
            'invoiced_kg' => 'decimal:3',
            'rate_per_kg' => 'decimal:4',
            'amount' => 'decimal:2',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(SalesCustomerOrder::class, 'order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(BagProduct::class, 'product_id');
    }

    public function danaCategory(): BelongsTo
    {
        return $this->belongsTo(DanaCategory::class, 'dana_category_id');
    }

    public function isDana(): bool
    {
        return ($this->line_type ?? 'bag') === 'dana';
    }

    public function displayName(): string
    {
        if ($this->isDana()) {
            $category = $this->danaCategory?->name ?? 'Dana';
            $color = trim((string) ($this->color ?? ''));

            return $color !== '' ? "{$category} — {$color}" : $category;
        }

        return $this->product?->name ?? '—';
    }
}