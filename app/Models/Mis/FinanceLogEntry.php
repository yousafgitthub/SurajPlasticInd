<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class FinanceLogEntry extends Model
{
    protected $table = 'mis_finance_log';

    protected $fillable = [
        'legacy_id', 'log_date', 'entry_type', 'amount', 'reference_type', 'reference_id', 'note',
    ];

    protected function casts(): array
    {
        return [
            'log_date' => 'date',
            'amount' => 'decimal:2',
        ];
    }
}