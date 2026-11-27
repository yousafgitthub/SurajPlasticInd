<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class DanaCategory extends Model
{
    protected $table = 'mis_dana_categories';

    protected $fillable = [
        'legacy_id', 'name', 'kind', 'default_color', 'creates_dana_stock', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'creates_dana_stock' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}