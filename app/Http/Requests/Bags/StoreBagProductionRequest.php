<?php

namespace App\Http\Requests\Bags;

use Illuminate\Foundation\Http\FormRequest;

class StoreBagProductionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $waste = $this->input('waste_kg');
        if ($waste === '' || $waste === null) {
            $waste = 0;
        }

        $this->merge([
            'waste_kg' => $waste,
        ]);
    }

    public function rules(): array
    {
        return [
            'batch_date' => ['required', 'date'],
            'product_id' => ['required', 'integer', 'exists:mis_bag_products,id'],
            'hall_id' => ['required', 'integer', 'exists:mis_halls,id'],
            'machine_id' => ['required', 'integer', 'exists:mis_machines,id'],
            'operator' => ['required', 'string', 'max:128'],
            'shift' => ['nullable', 'string', 'max:32'],
            'finished_kg' => ['required', 'numeric', 'min:0.001'],
            'waste_kg' => ['nullable', 'numeric', 'min:0'],
            'inputs' => ['required', 'array', 'min:1'],
            'inputs.*.dana_lot_id' => ['required', 'integer', 'exists:mis_stock_lots,id'],
            'inputs.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
