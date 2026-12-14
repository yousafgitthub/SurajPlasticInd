<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Expense extends Model
{
    protected $table = 'mis_expenses';

    protected $fillable = [
        'legacy_id', 'number', 'expense_date', 'category_id', 'expense_item_id', 'person_id', 'hall_ref', 'amount',
        'paid_amount', 'payment_method', 'description', 'attachment_name', 'payment_status', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'expense_date' => 'date',
            'amount' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'category_id');
    }

    public function expenseItem(): BelongsTo
    {
        return $this->belongsTo(ExpenseItem::class, 'expense_item_id');
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}