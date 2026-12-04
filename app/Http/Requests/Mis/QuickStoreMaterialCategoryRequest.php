<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueMaterialCategoryName;
use Illuminate\Foundation\Http\FormRequest;

class QuickStoreMaterialCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128', new UniqueMaterialCategoryName],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_unsorted_bucket' => ['boolean'],
        ];
    }
}