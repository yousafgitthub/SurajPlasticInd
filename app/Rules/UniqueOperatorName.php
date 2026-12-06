<?php

namespace App\Rules;

use App\Models\Mis\Person;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueOperatorName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = Person::query()
            ->whereHas('roles', fn ($query) => $query->where('role', 'worker'))
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('An operator with this name already exists.');
        }
    }
}
