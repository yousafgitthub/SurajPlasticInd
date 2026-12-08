<?php

namespace App\Http\Requests\Mis;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ImportFactoryStoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() === true;
    }

    public function rules(): array
    {
        return [
            'expenses' => ['nullable', 'array', 'max:200'],
            'expenses.*.id' => ['nullable', 'string', 'max:64'],
            'expenses.*.number' => ['nullable', 'string', 'max:32'],
            'expenses.*.date' => ['required', 'date'],
            'expenses.*.categoryId' => ['nullable', 'string', 'max:64'],
            'expenses.*.categoryName' => ['nullable', 'string', 'max:120'],
            'expenses.*.hallId' => ['nullable', 'string', 'max:64'],
            'expenses.*.amount' => ['required', 'numeric', 'min:0.01'],
            'expenses.*.paymentMethod' => ['nullable', 'string', 'max:32'],
            'expenses.*.paymentStatus' => ['nullable', Rule::in(['paid', 'unpaid', 'partial'])],
            'expenses.*.description' => ['nullable', 'string', 'max:500'],
            'expenses.*.attachmentName' => ['nullable', 'string', 'max:255'],
            'expenses.*.status' => ['nullable', Rule::in(['draft', 'posted', 'cancelled'])],
            'payrolls' => ['nullable', 'array', 'max:200'],
            'payrolls.*.id' => ['nullable', 'string', 'max:64'],
            'payrolls.*.number' => ['nullable', 'string', 'max:32'],
            'payrolls.*.date' => ['required', 'date'],
            'payrolls.*.personName' => ['required', 'string', 'max:160'],
            'payrolls.*.amount' => ['required', 'numeric', 'min:0.01'],
            'payrolls.*.paidAmount' => ['nullable', 'numeric', 'min:0'],
            'payrolls.*.paymentMethod' => ['nullable', 'string', 'max:32'],
            'payrolls.*.status' => ['nullable', Rule::in(['draft', 'posted', 'cancelled'])],
        ];
    }
}
