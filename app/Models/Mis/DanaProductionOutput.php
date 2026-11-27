<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DanaProductionOutput extends Model
{
    protected $table = 'mis_dana_production_outputs';

    protected $fillable = ['legacy_id', 'batch_id', 'category_id', 'color', 'qty_kg', 'line_order'];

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

    public function category(): BelongsTo
    {
        return $this->belongsTo(DanaCategory::class, 'category_id');
    }
}