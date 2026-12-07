<?php

namespace App\Rules;

use App\Models\Mis\ExpenseCategory;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueExpenseCategoryName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = ExpenseCategory::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('An expense category with this name already exists.');
        }
    }
}
