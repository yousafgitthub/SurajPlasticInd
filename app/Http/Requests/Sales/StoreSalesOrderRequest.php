<?php

namespace App\Http\Requests\Sales;

use Illuminate\Foundation\Http\FormRequest;

class StoreSalesOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if ($this->input('expected_delivery_date') === '') {
            $this->merge(['expected_delivery_date' => null]);
        }
    }

    public function rules(): array
    {
        return [
            'order_date' => ['required', 'date'],
            'expected_delivery_date' => ['nullable', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.product_id' => ['required', 'integer', 'exists:mis_bag_products,id'],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
