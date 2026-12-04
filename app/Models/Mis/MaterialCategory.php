<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class MaterialCategory extends Model
{
    protected $table = 'mis_material_categories';

    protected $fillable = ['legacy_id', 'name', 'description', 'is_unsorted_bucket', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_unsorted_bucket' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}