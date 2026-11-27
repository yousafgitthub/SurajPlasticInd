<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KhataEntry extends Model
{
    protected $table = 'mis_khata_entries';

    protected $fillable = [
        'legacy_id', 'person_id', 'entry_date', 'entry_type', 'amount',
        'reference_type', 'reference_id', 'note', 'is_reversal',
    ];

    protected function casts(): array
    {
        return [
            'entry_date' => 'date',
            'amount' => 'decimal:2',
            'is_reversal' => 'boolean',
        ];
    }

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }
}