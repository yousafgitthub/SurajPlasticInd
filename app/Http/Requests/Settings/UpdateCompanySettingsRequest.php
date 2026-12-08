<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompanySettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() === true;
    }

    public function rules(): array
    {
        return [
            'company_name' => ['required', 'string', 'max:160'],
            'company_address' => ['nullable', 'string', 'max:500'],
            'company_phone' => ['nullable', 'string', 'max:40'],
            'company_email' => ['nullable', 'email', 'max:160'],
            'company_whatsapp' => ['nullable', 'string', 'max:40'],
            'company_hours' => ['nullable', 'string', 'max:120'],
            'receipt_language' => ['required', 'string', Rule::in(['en', 'ur'])],
        ];
    }

    public function messages(): array
    {
        return [
            'company_name.required' => 'Factory name is required.',
            'receipt_language.in' => 'Choose English or Urdu for receipts.',
        ];
    }
}
