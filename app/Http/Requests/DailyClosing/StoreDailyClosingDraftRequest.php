<?php

namespace App\Http\Requests\DailyClosing;

use Illuminate\Foundation\Http\FormRequest;

class StoreDailyClosingDraftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'business_date' => ['required', 'date'],
            'cash_account_id' => ['required', 'integer', 'exists:mis_cash_accounts,id'],
            'opening_balance' => ['nullable', 'numeric', 'min:0'],
            'actual_closing_balance' => ['nullable', 'numeric', 'min:0'],
            'difference_reason' => ['nullable', 'string', 'max:500'],
        ];
    }
}
