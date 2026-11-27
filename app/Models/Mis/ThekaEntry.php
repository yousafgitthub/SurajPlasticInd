<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ThekaEntry extends Model
{
    protected $table = 'mis_theka_entries';

    protected $fillable = [
        'legacy_id', 'number', 'entry_date', 'operator_id', 'person_id', 'hall_id', 'machine_id',
        'production_kg', 'rate_per_kg', 'earning_amount', 'dana_batch_id', 'notes',
        'approval_status', 'payroll_id', 'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'entry_date' => 'date',
            'production_kg' => 'decimal:3',
            'rate_per_kg' => 'decimal:4',
            'earning_amount' => 'decimal:2',
            'approved_at' => 'datetime',
        ];
    }

    public function operator(): BelongsTo
    {
        return $this->belongsTo(MachineOperator::class, 'operator_id');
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

    public function danaBatch(): BelongsTo
    {
        return $this->belongsTo(DanaProductionBatch::class, 'dana_batch_id');
    }

    public function payroll(): BelongsTo
    {
        return $this->belongsTo(PayrollDocument::class, 'payroll_id');
    }
}