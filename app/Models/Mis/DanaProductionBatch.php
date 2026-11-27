<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DanaProductionBatch extends Model
{
    protected $table = 'mis_dana_production_batches';

    protected $fillable = [
        'legacy_id', 'number', 'batch_date', 'hall_id', 'machine_id', 'operator', 'shift', 'notes',
        'total_input_kg', 'total_good_output_kg', 'total_waste_kg', 'unaccounted_kg', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'batch_date' => 'date',
            'total_input_kg' => 'decimal:3',
            'total_good_output_kg' => 'decimal:3',
            'total_waste_kg' => 'decimal:3',
            'unaccounted_kg' => 'decimal:3',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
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
        return $this->hasMany(DanaProductionInput::class, 'batch_id')->orderBy('line_order');
    }

    public function outputs(): HasMany
    {
        return $this->hasMany(DanaProductionOutput::class, 'batch_id')->orderBy('line_order');
    }

    public function wastes(): HasMany
    {
        return $this->hasMany(DanaProductionWaste::class, 'batch_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}