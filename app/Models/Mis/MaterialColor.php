<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class MaterialColor extends Model
{
    protected $table = 'mis_material_colors';

    protected $fillable = ['legacy_id', 'name', 'color_code', 'description', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}