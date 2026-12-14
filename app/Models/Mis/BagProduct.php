<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class BagProduct extends Model
{
    protected $table = 'mis_bag_products';

    protected $fillable = ['legacy_id', 'name', 'kg_per_bag', 'is_active'];

    protected function casts(): array
    {
        return [
            'kg_per_bag' => 'float',
            'is_active' => 'boolean',
        ];
    }

    public function bagModeKgPerBag(): ?float
    {
        if (! $this->is_active) {
            return null;
        }
        $weight = $this->kg_per_bag;
        if ($weight === null || (float) $weight <= 0) {
            return null;
        }

        return round((float) $weight, 3);
    }
}