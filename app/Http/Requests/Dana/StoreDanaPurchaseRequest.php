<?php

namespace App\Http\Requests\Dana;

use Illuminate\Foundation\Http\FormRequest;

class StoreDanaPurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $paid = $this->input('paid_amount');
        if ($paid === '' || $paid === null) {
            $paid = 0;
        }

        $lines = collect($this->input('lines', []))
            ->map(function ($line) {
                if (! is_array($line)) {
                    return $line;
                }
                if (($line['qty_bags'] ?? '') === '' || $line['qty_bags'] === null) {
                    $line['qty_bags'] = 0;
                }

                return $line;
            })
            ->all();

        $this->merge([
            'paid_amount' => $paid,
            'lines' => $lines,
        ]);
    }

    public function rules(): array
    {
        return [
            'purchase_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'lines.*.color' => ['required', 'string', 'max:64'],
            'lines.*.qty_bags' => ['nullable', 'integer', 'min:0'],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
