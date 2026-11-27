<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Hall extends Model
{
    protected $table = 'mis_halls';

    protected $fillable = ['legacy_id', 'name', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function machines(): HasMany
    {
        return $this->hasMany(Machine::class, 'hall_id');
    }
}