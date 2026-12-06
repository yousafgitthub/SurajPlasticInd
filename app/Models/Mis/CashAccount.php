<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CashAccount extends Model
{
    protected $table = 'mis_cash_accounts';

    protected $fillable = [
        'code', 'name', 'kind', 'opening_balance', 'opening_date', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'opening_balance' => 'decimal:2',
            'opening_date' => 'date',
            'is_active' => 'boolean',
        ];
    }

    public function isPhysicalCash(): bool
    {
        return $this->kind === 'cash';
    }

    public function closings(): HasMany
    {
        return $this->hasMany(DailyClosing::class, 'cash_account_id');
    }
}
