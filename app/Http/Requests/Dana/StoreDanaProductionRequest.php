<?php

namespace App\Http\Requests\Dana;

use Illuminate\Foundation\Http\FormRequest;

class StoreDanaProductionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $machineId = $this->input('machine_id');
        if ($machineId === '' || $machineId === 0 || $machineId === '0') {
            $machineId = null;
        }

        $operatorId = $this->input('operator_id');
        if ($operatorId === '' || $operatorId === 0 || $operatorId === '0') {
            $operatorId = null;
        }

        $this->merge([
            'machine_id' => $machineId,
            'operator_id' => $operatorId,
            'operator' => trim((string) $this->input('operator', '')),
        ]);
    }

    public function rules(): array
    {
        return [
            'batch_date' => ['required', 'date'],
            'hall_id' => ['required', 'integer', 'exists:mis_halls,id'],
            'machine_id' => ['nullable', 'integer', 'exists:mis_machines,id'],
            'operator_id' => ['nullable', 'integer', 'exists:mis_people,id'],
            'operator' => ['nullable', 'string', 'max:128'],
            'shift' => ['nullable', 'string', 'max:32'],
            'inputs' => ['required', 'array', 'min:1'],
            'inputs.*.raw_lot_id' => ['nullable', 'integer', 'exists:mis_stock_lots,id'],
            'inputs.*.category_id' => ['nullable', 'integer', 'exists:mis_material_categories,id'],
            'inputs.*.color' => ['nullable', 'string', 'max:64'],
            'inputs.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'outputs' => ['nullable', 'array'],
            'outputs.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'outputs.*.color' => ['required', 'string', 'max:64'],
            'outputs.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'wastes' => ['nullable', 'array'],
            'wastes.*.category_id' => ['required', 'integer', 'exists:mis_dana_categories,id'],
            'wastes.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
