<?php

namespace App\Rules;

use App\Models\Mis\Machine;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueMachineName implements ValidationRule
{
    public function __construct(private readonly int $hallId) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = trim((string) $value);
        if ($name === '' || $this->hallId < 1) {
            return;
        }

        $exists = Machine::query()
            ->where('hall_id', $this->hallId)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->exists();

        if ($exists) {
            $fail('A machine with this name already exists in this hall.');
        }
    }
}
