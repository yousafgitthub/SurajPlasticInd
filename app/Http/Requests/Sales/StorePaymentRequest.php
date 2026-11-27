<?php

namespace App\Http\Requests\Sales;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'payment_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'direction' => ['required', Rule::in(['in', 'out'])],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(['cash', 'bank', 'jazzcash', 'easypaisa', 'other'])],
            'reference' => ['nullable', 'string', 'max:128'],
            'notes' => ['nullable', 'string'],
            'allocations' => ['nullable', 'array'],
            'allocations.*.target_type' => ['required', Rule::in(['sales_invoice', 'plastic_receipt', 'dana_purchase'])],
            'allocations.*.target_id' => ['required', 'string', 'max:64'],
            'allocations.*.amount' => ['required', 'numeric', 'min:0.01'],
            'post' => ['sometimes', 'boolean'],
        ];
    }
}
