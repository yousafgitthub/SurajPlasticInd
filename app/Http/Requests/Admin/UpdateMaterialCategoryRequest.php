<?php

namespace App\Http\Requests\Admin;

use App\Models\Mis\MaterialCategory;
use App\Rules\UniqueMaterialCategoryName;
use Illuminate\Foundation\Http\FormRequest;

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
            'name' => ['required', 'string', 'max:128', new UniqueMaterialCategoryName($category->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_unsorted_bucket' => ['boolean'],
            'is_active' => ['boolean'],
        ];
    }
}