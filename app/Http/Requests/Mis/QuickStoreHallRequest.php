<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueHallName;
use Illuminate\Foundation\Http\FormRequest;

class QuickStoreHallRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('name')) {
            $this->merge(['name' => trim((string) $this->input('name'))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128', new UniqueHallName],
        ];
    }
}
