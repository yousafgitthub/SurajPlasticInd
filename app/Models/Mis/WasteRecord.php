<?php

namespace App\Models\Mis;

use App\Enums\DocumentStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WasteRecord extends Model
{
    protected $table = 'mis_waste_records';

    protected $fillable = [
        'legacy_id', 'number', 'record_date', 'waste_type_id', 'qty_kg', 'hall_id',
        'stock_lot_id', 'reference_type', 'reference_id', 'notes', 'status', 'created_by', 'posted_at',
    ];

    protected function casts(): array
    {
        return [
            'record_date' => 'date',
            'qty_kg' => 'decimal:3',
            'status' => DocumentStatus::class,
            'posted_at' => 'datetime',
        ];
    }

    public function wasteType(): BelongsTo
    {
        return $this->belongsTo(WasteType::class, 'waste_type_id');
    }

    public function hall(): BelongsTo
    {
        return $this->belongsTo(Hall::class);
    }

    public function stockLot(): BelongsTo
    {
        return $this->belongsTo(StockLot::class, 'stock_lot_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}