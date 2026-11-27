<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PayrollLine extends Model
{
    protected $table = 'mis_payroll_lines';

    protected $fillable = [
        'payroll_document_id', 'theka_entry_id', 'description', 'amount', 'line_order',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
        ];
    }

    public function payrollDocument(): BelongsTo
    {
        return $this->belongsTo(PayrollDocument::class, 'payroll_document_id');
    }

    public function thekaEntry(): BelongsTo
    {
        return $this->belongsTo(ThekaEntry::class, 'theka_entry_id');
    }
}