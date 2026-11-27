<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MachineOperator extends Model
{
    protected $table = 'mis_machine_operators';

    protected $fillable = [
        'legacy_id', 'person_id', 'hall_id', 'machine_id', 'per_kg_rate',
        'payment_method', 'is_active', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'per_kg_rate' => 'decimal:4',
            'is_active' => 'boolean',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function hall(): BelongsTo
    {
        return $this->belongsTo(Hall::class);
    }

    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    public function thekaEntries(): HasMany
    {
        return $this->hasMany(ThekaEntry::class, 'operator_id');
    }
}