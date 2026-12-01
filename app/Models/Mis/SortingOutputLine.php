<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SortingOutputLine extends Model
{
    protected $table = 'mis_sorting_output_lines';

    protected $fillable = [
        'sorting_batch_id', 'category_id', 'color_id', 'color', 'qty_kg', 'line_order',
    ];

    protected function casts(): array
    {
        return [
            'qty_kg' => 'decimal:3',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MaterialCategory::class, 'category_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(SortingBatch::class, 'sorting_batch_id');
    }

    public function materialColor(): BelongsTo
    {
        return $this->belongsTo(MaterialColor::class, 'color_id');
    }
}