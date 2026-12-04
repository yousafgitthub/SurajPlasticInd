<?php

namespace App\Rules;

use App\Models\Mis\DanaCategory;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueDanaCategoryName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = DanaCategory::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('A Dana category with this name already exists.');
        }
    }
}