<?php

namespace App\Rules;

use App\Models\Mis\BagProduct;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueBagProductName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = BagProduct::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('A bag product with this name already exists.');
        }
    }
}
