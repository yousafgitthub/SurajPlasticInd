<?php

namespace App\Rules;

use App\Models\Mis\Hall;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueHallName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = Hall::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('A production hall with this name already exists.');
        }
    }
}
