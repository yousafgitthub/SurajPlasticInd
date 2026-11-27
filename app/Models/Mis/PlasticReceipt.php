<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PlasticReceipt extends Model
{
    protected $table = 'mis_plastic_receipts';

    protected $fillable = [
        'legacy_id', 'number', 'receipt_date', 'person_id', 'vehicle_ref', 'notes',
        'total_kg', 'total_amount', 'paid_amount', 'outstanding_amount', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'receipt_date' => 'date',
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
        return $this->hasMany(PlasticReceiptLine::class, 'receipt_id')->orderBy('line_order');
    }

    public function getRouteKeyName(): string
    {
        return 'id';
    }
}