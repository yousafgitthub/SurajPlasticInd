<?php

namespace App\Http\Requests\Payroll;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePayrollRequest extends FormRequest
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

        $this->merge(['paid_amount' => $paid]);
    }

    public function rules(): array
    {
        return [
            'payroll_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'payment_method' => ['nullable', Rule::in(['cash', 'bank', 'jazzcash', 'easypaisa', 'other'])],
            'post' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'person_id.required' => 'Please select a worker.',
            'amount.required' => 'Enter the payroll amount.',
            'amount.min' => 'Amount must be greater than zero.',
        ];
    }
}
