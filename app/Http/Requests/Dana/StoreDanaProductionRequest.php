<?php

namespace App\Http\Requests\Dana;

use Illuminate\Foundation\Http\FormRequest;

class StoreDanaProductionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'batch_date' => ['required', 'date'],
            'hall_id' => ['required', 'integer', 'exists:mis_halls,id'],
            'machine_id' => ['required', 'integer', 'exists:mis_machines,id'],
            'operator' => ['required', 'string', 'max:128'],
            'shift' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string'],
            'inputs' => ['required', 'array', 'min:1'],
            'inputs.*.raw_lot_id' => ['required', 'integer', 'exists:mis_stock_lots,id'],
            'inputs.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'outputs' => ['nullable', 'array'],
            'outputs.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'outputs.*.color' => ['required', 'string', 'max:64'],
            'outputs.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'wastes' => ['nullable', 'array'],
            'wastes.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'wastes.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'wastes.*.note' => ['nullable', 'string', 'max:500'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
