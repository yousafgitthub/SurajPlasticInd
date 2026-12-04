<?php

namespace App\Rules;

use App\Models\Mis\MaterialColor;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueMaterialColorName implements ValidationRule
{
    public function __construct(private ?int $ignoreId = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '') {
            return;
        }

        $exists = MaterialColor::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->when($this->ignoreId !== null, fn ($query) => $query->where('id', '!=', $this->ignoreId))
            ->exists();

        if ($exists) {
            $fail('A color with this name already exists.');
        }
    }
}