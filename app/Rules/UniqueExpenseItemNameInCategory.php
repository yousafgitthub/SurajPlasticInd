<?php

namespace App\Rules;

use App\Models\Mis\ExpenseItem;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueExpenseItemNameInCategory implements ValidationRule
{
    public function __construct(private readonly ?int $categoryId) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '' || ! $this->categoryId) {
            return;
        }

        $exists = ExpenseItem::query()
            ->where('category_id', $this->categoryId)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('An expense item with this name already exists in that category.');
        }
    }
}
