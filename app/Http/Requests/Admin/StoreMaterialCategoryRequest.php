<?php

namespace App\Http\Requests\Admin;

use App\Rules\UniqueMaterialCategoryName;
use Illuminate\Foundation\Http\FormRequest;

class StoreMaterialCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128', new UniqueMaterialCategoryName],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_unsorted_bucket' => ['boolean'],
            'is_active' => ['boolean'],
        ];
    }
}