<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueDanaCategoryName;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class QuickStoreDanaCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128', new UniqueDanaCategoryName],
            'purpose' => ['required', 'string', Rule::in(['good', 'scrap'])],
            'default_color' => ['required_if:purpose,good', 'nullable', 'string', 'max:64'],
        ];
    }
}