<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DanaPurchase extends Model
{
    protected $table = 'mis_dana_purchases';

    protected $fillable = [
        'legacy_id', 'number', 'purchase_date', 'person_id', 'notes',
        'total_kg', 'total_amount', 'paid_amount', 'outstanding_amount', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'purchase_date' => 'date',
            'total_kg' => 'decimal:3',
            'total_amount' => 'decimal:2',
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
        return $this->hasMany(DanaPurchaseLine::class, 'purchase_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}