<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BagProductionBatch extends Model
{
    protected $table = 'mis_bag_production_batches';

    protected $fillable = [
        'legacy_id', 'number', 'batch_date', 'product_id', 'hall_id', 'machine_id',
        'operator', 'shift', 'notes', 'finished_kg', 'waste_kg', 'total_dana_kg', 'unaccounted_kg',
        'status', 'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'batch_date' => 'date',
            'finished_kg' => 'decimal:3',
            'waste_kg' => 'decimal:3',
            'total_dana_kg' => 'decimal:3',
            'unaccounted_kg' => 'decimal:3',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(BagProduct::class, 'product_id');
    }

    public function hall(): BelongsTo
    {
        return $this->belongsTo(Hall::class);
    }

    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    public function inputs(): HasMany
    {
        return $this->hasMany(BagProductionInput::class, 'batch_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}