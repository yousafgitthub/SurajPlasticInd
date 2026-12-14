<?php

namespace App\Http\Requests\Sales;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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

        $lines = $this->input('lines');
        if (! is_array($lines)) {
            return;
        }
        $normalized = [];
        foreach ($lines as $line) {
            if (! is_array($line)) {
                $normalized[] = $line;
                continue;
            }
            if (! array_key_exists('line_type', $line) || $line['line_type'] === null || $line['line_type'] === '') {
                $line['line_type'] = 'bag';
            }
            $normalized[] = $line;
        }
        $this->merge(['lines' => $normalized]);
    }

    public function rules(): array
    {
        return [
            'order_date' => ['required', 'date'],
            'expected_delivery_date' => ['nullable', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.line_type' => ['required', Rule::in(['bag', 'dana'])],
            'lines.*.product_id' => ['nullable', 'integer', 'exists:mis_bag_products,id', 'required_if:lines.*.line_type,bag'],
            'lines.*.dana_category_id' => ['nullable', 'integer', 'exists:mis_dana_categories,id', 'required_if:lines.*.line_type,dana'],
            'lines.*.color' => ['nullable', 'string', 'max:64', 'required_if:lines.*.line_type,dana'],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
