<?php

namespace App\Http\Requests\Expenses;

use App\Models\Mis\ExpenseItem;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreExpenseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'expense_date' => ['required', 'date'],
            'category_id' => ['required', 'integer', 'exists:mis_expense_categories,id'],
            'expense_item_id' => ['nullable', 'integer', 'exists:mis_expense_items,id'],
            'person_id' => ['nullable', 'integer', 'exists:mis_people,id'],
            'hall_ref' => ['required', 'string', 'max:64'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'payment_method' => ['nullable', Rule::in(['cash', 'bank', 'jazzcash', 'easypaisa', 'other'])],
            'payment_status' => ['nullable', Rule::in(['paid', 'unpaid', 'partial'])],
            'description' => ['nullable', 'string', 'max:500'],
            'attachment_name' => ['nullable', 'string', 'max:255'],
            'post' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $amount = (float) $this->input('amount', 0);
            if ($this->filled('paid_amount') && (float) $this->input('paid_amount') - $amount > 0.01) {
                $validator->errors()->add('paid_amount', 'Paid amount cannot be more than the expense total.');
            }

            if (! $this->filled('expense_item_id')) {
                return;
            }
            $item = ExpenseItem::query()->find((int) $this->input('expense_item_id'));
            if (! $item || ! $item->is_active) {
                $validator->errors()->add('expense_item_id', 'Select a valid expense item.');

                return;
            }
            if ((int) $item->category_id !== (int) $this->input('category_id')) {
                $validator->errors()->add('expense_item_id', 'Expense item does not belong to the selected category.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'category_id.required' => 'Select an expense category.',
            'amount.required' => 'Enter the expense amount.',
            'amount.min' => 'Amount must be greater than zero.',
            'paid_amount.min' => 'Paid amount cannot be negative.',
        ];
    }
}
