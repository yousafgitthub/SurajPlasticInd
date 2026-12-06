<?php

namespace App\Models\Mis;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DailyClosing extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_CLOSED = 'closed';

    public const STATUS_REOPENED = 'reopened';

    protected $table = 'mis_daily_closings';

    protected $fillable = [
        'business_date', 'cash_account_id', 'generation',
        'opening_balance', 'total_cash_received', 'total_cash_paid',
        'expected_closing_balance', 'actual_closing_balance', 'difference',
        'difference_reason', 'status', 'opening_source', 'snapshot',
        'closed_by', 'closed_at', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'business_date' => 'date',
            'opening_balance' => 'decimal:2',
            'total_cash_received' => 'decimal:2',
            'total_cash_paid' => 'decimal:2',
            'expected_closing_balance' => 'decimal:2',
            'actual_closing_balance' => 'decimal:2',
            'difference' => 'decimal:2',
            'snapshot' => 'array',
            'closed_at' => 'datetime',
        ];
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(CashAccount::class, 'cash_account_id');
    }

    public function closer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function audits(): HasMany
    {
        return $this->hasMany(DailyClosingAudit::class, 'daily_closing_id')->orderByDesc('id');
    }

    public function isClosed(): bool
    {
        return $this->status === self::STATUS_CLOSED;
    }
}
