<?php

namespace App\Http\Requests\Dana;

use Illuminate\Foundation\Http\FormRequest;

class StoreDanaPurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'purchase_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'notes' => ['nullable', 'string'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'lines.*.color' => ['required', 'string', 'max:64'],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
