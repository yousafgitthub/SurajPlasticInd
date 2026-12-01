<?php

namespace App\Http\Requests\RawPlastic;

use App\Support\Mis\MaterialLineRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePlasticSortingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $outputs = collect($this->input('outputs', []))
            ->map(function ($line) {
                if (! is_array($line)) {
                    return $line;
                }
                $line['color_id'] = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);

                return $line;
            })
            ->all();

        $this->merge(['outputs' => $outputs]);
    }

    public function rules(): array
    {
        return [
            'batch_date' => ['required', 'date'],
            'source_lot_id' => ['required', 'integer', 'exists:mis_stock_lots,id'],
            'hall' => ['nullable', 'string', 'max:64'],
            'operator' => ['nullable', 'string', 'max:128'],
            'notes' => ['nullable', 'string'],
            'input_kg' => ['required', 'numeric', 'min:0.001'],
            'unsorted_remainder_kg' => ['nullable', 'numeric', 'min:0'],
            'outputs' => ['required', 'array'],
            'outputs.*.category_id' => ['required', 'integer', Rule::exists('mis_material_categories', 'id')->where('is_active', true)],
            'outputs.*.color_id' => ['nullable', 'integer', Rule::exists('mis_material_colors', 'id')],
            'outputs.*.qty_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'source_lot_id.required' => 'Please select an unsorted stock lot.',
            'outputs.*.category_id.required' => 'Please select a category.',
            'outputs.*.color_id.exists' => 'This color is invalid.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $outputs = $this->input('outputs', []);
            if (! is_array($outputs)) {
                return;
            }

            foreach ($outputs as $index => $line) {
                if (! is_array($line)) {
                    continue;
                }
                $qty = (float) ($line['qty_kg'] ?? 0);
                if ($qty <= 0) {
                    continue;
                }

                $colorId = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);
                if ($colorId === null) {
                    $validator->errors()->add("outputs.{$index}.color_id", 'Please select a color for this output line.');
                }
            }
        });
    }
}