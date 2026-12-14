<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueExpenseItemNameInCategory;
use Illuminate\Foundation\Http\FormRequest;

class QuickStoreExpenseItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $categoryId = $this->filled('category_id') ? (int) $this->input('category_id') : null;

        return [
            'category_id' => ['required', 'integer', 'exists:mis_expense_categories,id'],
            'name' => ['required', 'string', 'max:128', new UniqueExpenseItemNameInCategory($categoryId)],
        ];
    }

    public function messages(): array
    {
        return [
            'category_id.required' => 'Select an expense category for this item.',
            'name.required' => 'Enter an expense item name.',
        ];
    }
}
