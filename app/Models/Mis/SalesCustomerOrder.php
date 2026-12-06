<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SalesCustomerOrder extends Model
{
    protected $table = 'mis_sales_customer_orders';

    protected $fillable = [
        'legacy_id', 'number', 'order_date', 'expected_delivery_date', 'person_id', 'notes',
        'subtotal', 'discount', 'total_amount', 'total_kg',
        'fulfilment_status', 'payment_status', 'status', 'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'order_date' => 'date',
            'expected_delivery_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'total_kg' => 'decimal:3',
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
        return $this->hasMany(SalesCustomerOrderLine::class, 'order_id')->orderBy('line_order');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(SalesInvoice::class, 'order_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}