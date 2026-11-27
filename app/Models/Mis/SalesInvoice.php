<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SalesInvoice extends Model
{
    protected $table = 'mis_sales_invoices';

    protected $fillable = [
        'legacy_id', 'number', 'invoice_date', 'person_id', 'order_id', 'notes',
        'subtotal', 'discount', 'total_amount', 'total_kg',
        'received_amount', 'outstanding_amount', 'payment_status', 'status',
        'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'invoice_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'total_kg' => 'decimal:3',
            'received_amount' => 'decimal:2',
            'outstanding_amount' => 'decimal:2',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(SalesCustomerOrder::class, 'order_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(SalesInvoiceLine::class, 'invoice_id')->orderBy('line_order');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}