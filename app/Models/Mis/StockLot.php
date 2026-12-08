<?php

namespace App\Models\Mis;

use App\Support\Mis\MisMath;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockLot extends Model
{
    protected $table = 'mis_stock_lots';

    protected $fillable = [
        'legacy_id', 'lot_identity', 'stock_kind', 'person_id', 'category_id', 'color', 'sorted_state',
        'dana_source', 'product_id', 'waste_type_id', 'available_kg', 'produced_kg',
        'sold_kg', 'adjusted_kg', 'avg_rate', 'source_receipt_id', 'source_batch_id',
        'hall_id', 'last_movement_at',
    ];

    protected function casts(): array
    {
        return [
            'available_kg' => 'decimal:3',
            'produced_kg' => 'decimal:3',
            'sold_kg' => 'decimal:3',
            'adjusted_kg' => 'decimal:3',
            'avg_rate' => 'decimal:4',
            'last_movement_at' => 'datetime',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MaterialCategory::class, 'category_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(BagProduct::class, 'product_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class, 'lot_id');
    }

    /**
     * Delete empty lots this reversal touched that have no remaining movements.
     * Never deletes lots that still belong to other documents.
     *
     * @param  iterable<int|string|null>  $lotIds
     */
    public static function deleteEmptyOrphansTouchedBy(iterable $lotIds): void
    {
        $ids = collect($lotIds)->filter()->unique()->values()->all();
        if ($ids === []) {
            return;
        }

        static::query()
            ->whereIn('id', $ids)
            ->where('available_kg', '<=', MisMath::KG_EPS)
            ->whereDoesntHave('movements')
            ->delete();
    }
}