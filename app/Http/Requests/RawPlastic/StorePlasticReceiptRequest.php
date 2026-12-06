<?php

namespace App\Http\Requests\RawPlastic;

use App\Models\Mis\MaterialCategory;
use App\Support\Mis\MaterialLineRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePlasticReceiptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $lines = collect($this->input('lines', []))
            ->map(function ($line) {
                if (! is_array($line)) {
                    return $line;
                }
                $line['color_id'] = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);

                return $line;
            })
            ->all();

        $personId = $this->input('person_id');
        if ($personId === '' || $personId === 0 || $personId === '0') {
            $personId = null;
        }

        $paid = $this->input('paid_amount');
        if ($paid === '' || $paid === null) {
            $paid = 0;
        }

        $this->merge([
            'lines' => $lines,
            'person_id' => $personId,
            'paid_amount' => $paid,
        ]);
    }

    public function rules(): array
    {
        return [
            'receipt_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'vehicle_ref' => ['nullable', 'string', 'max:64'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.category_id' => ['required', 'integer', Rule::exists('mis_material_categories', 'id')->where('is_active', true)],
            'lines.*.color_id' => ['nullable', 'integer', Rule::exists('mis_material_colors', 'id')],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'person_id.required' => 'Please select a supplier.',
            'lines.required' => 'Add at least one material line.',
            'lines.*.category_id.required' => 'Please select a category.',
            'lines.*.category_id.exists' => 'This category is inactive or invalid.',
            'lines.*.color_id.exists' => 'This color is invalid.',
            'lines.*.qty_kg.required' => 'Enter KG for each line.',
            'lines.*.qty_kg.min' => 'KG must be greater than zero.',
            'lines.*.rate_per_kg.required' => 'Enter rate per KG.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $lines = $this->input('lines', []);
            if (! is_array($lines)) {
                return;
            }

            $categories = MaterialCategory::query()
                ->whereIn('id', collect($lines)->pluck('category_id')->filter())
                ->get()
                ->keyBy('id');

            foreach ($lines as $index => $line) {
                if (! is_array($line)) {
                    continue;
                }
                $category = $categories->get((int) ($line['category_id'] ?? 0));
                if (! $category) {
                    continue;
                }

                $colorId = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);
                if (MaterialLineRules::receiptLineRequiresColor($category) && $colorId === null) {
                    $validator->errors()->add("lines.{$index}.color_id", 'Please select a color for this material.');
                }
            }
        });
    }
}