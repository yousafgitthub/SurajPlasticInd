<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class WasteType extends Model
{
    protected $table = 'mis_waste_types';

    protected $fillable = ['legacy_id', 'name', 'disposition', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}