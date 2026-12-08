<?php

namespace App\Http\Requests\Website;

use App\Services\Mis\WebsiteEnquiryService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreQuoteEnquiryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_name' => ['required', 'string', 'max:120'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'phone' => ['required', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:160'],
            'product_type' => ['nullable', 'string', Rule::in(array_keys(WebsiteEnquiryService::PRODUCT_TYPES))],
            'product_requirement' => ['nullable', 'string', 'max:2000'],
            'quantity' => ['nullable', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:4000'],
            'website' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            if (filled($this->input('website'))) {
                return;
            }
            if (! filled($this->input('product_type')) && ! filled($this->input('product_requirement'))) {
                $validator->errors()->add('product_type', 'Select a bag type or describe the requirement.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'customer_name.required' => 'Please enter your name.',
            'phone.required' => 'Please enter a contact number.',
            'email.email' => 'Enter a valid email address, or leave it blank.',
        ];
    }
}
