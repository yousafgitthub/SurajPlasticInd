<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PayrollDocument extends Model
{
    protected $table = 'mis_payroll_documents';

    protected $fillable = [
        'legacy_id', 'number', 'person_id', 'period_type', 'period_start', 'period_end',
        'gross_earning', 'advance_amount', 'deduction_amount', 'net_payable',
        'paid_amount', 'outstanding_amount', 'payment_method', 'notes', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'gross_earning' => 'decimal:2',
            'advance_amount' => 'decimal:2',
            'deduction_amount' => 'decimal:2',
            'net_payable' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'outstanding_amount' => 'decimal:2',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(PayrollLine::class, 'payroll_document_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}