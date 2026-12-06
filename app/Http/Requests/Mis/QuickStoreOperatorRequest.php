<?php

namespace App\Http\Requests\Mis;

use Illuminate\Foundation\Http\FormRequest;

class QuickStoreOperatorRequest extends FormRequest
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
        if ($this->has('phone')) {
            $this->merge(['phone' => trim((string) $this->input('phone'))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128'],
            'phone' => ['nullable', 'string', 'max:32'],
        ];
    }
}
