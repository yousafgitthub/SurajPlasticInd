<?php

namespace App\Http\Requests\Admin;

use App\Models\Mis\MaterialCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMaterialCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var MaterialCategory $category */
        $category = $this->route('category');

        return [
            'name' => ['required', 'string', 'max:128', Rule::unique('mis_material_categories', 'name')->ignore($category->id)],
            'is_unsorted_bucket' => ['boolean'],
            'is_active' => ['boolean'],
        ];
    }
}