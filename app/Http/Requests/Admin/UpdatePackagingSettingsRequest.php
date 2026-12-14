<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdatePackagingSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() === true;
    }

    protected function prepareForValidation(): void
    {
        $bagProducts = $this->input('bag_products');
        if (is_array($bagProducts)) {
            $bagProducts = array_map(function ($row) {
                if (! is_array($row)) {
                    return $row;
                }
                if (($row['kg_per_bag'] ?? null) === '' || ($row['kg_per_bag'] ?? null) === null) {
                    $row['kg_per_bag'] = null;
                }

                return $row;
            }, $bagProducts);
            $this->merge(['bag_products' => $bagProducts]);
        }

        $danaCategories = $this->input('dana_categories');
        if (is_array($danaCategories)) {
            $danaCategories = array_map(function ($row) {
                if (! is_array($row)) {
                    return $row;
                }
                if (($row['kg_per_bag'] ?? null) === '' || ($row['kg_per_bag'] ?? null) === null) {
                    $row['kg_per_bag'] = null;
                }

                return $row;
            }, $danaCategories);
            $this->merge(['dana_categories' => $danaCategories]);
        }
    }

    public function rules(): array
    {
        return [
            'bag_products' => ['required', 'array'],
            'bag_products.*.id' => ['required', 'integer', 'exists:mis_bag_products,id'],
            'bag_products.*.kg_per_bag' => ['nullable', 'numeric', 'gt:0'],
            'dana_categories' => ['required', 'array'],
            'dana_categories.*.id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'dana_categories.*.kg_per_bag' => ['nullable', 'numeric', 'gt:0'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            foreach (['bag_products', 'dana_categories'] as $key) {
                $rows = $this->input($key, []);
                if (! is_array($rows)) {
                    continue;
                }
                foreach ($rows as $index => $row) {
                    if (! is_array($row)) {
                        continue;
                    }
                    $weight = $row['kg_per_bag'] ?? null;
                    if ($weight !== null && (float) $weight <= 0) {
                        $validator->errors()->add(
                            "{$key}.{$index}.kg_per_bag",
                            'KG per bag must be greater than zero, or leave blank to disable Bags mode.',
                        );
                    }
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'bag_products.*.kg_per_bag.gt' => 'KG per bag must be greater than zero, or leave blank to disable Bags mode.',
            'dana_categories.*.kg_per_bag.gt' => 'KG per bag must be greater than zero, or leave blank to disable Bags mode.',
        ];
    }
}
