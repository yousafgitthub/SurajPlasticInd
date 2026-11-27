<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SortingBatch extends Model
{
    protected $table = 'mis_sorting_batches';

    protected $fillable = [
        'legacy_id', 'number', 'batch_date', 'source_lot_id', 'source_receipt_id',
        'hall', 'operator', 'notes', 'input_kg', 'unsorted_remainder_kg', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'batch_date' => 'date',
            'input_kg' => 'decimal:3',
            'unsorted_remainder_kg' => 'decimal:3',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function sourceLot(): BelongsTo
    {
        return $this->belongsTo(StockLot::class, 'source_lot_id');
    }

    public function outputs(): HasMany
    {
        return $this->hasMany(SortingOutputLine::class, 'sorting_batch_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}