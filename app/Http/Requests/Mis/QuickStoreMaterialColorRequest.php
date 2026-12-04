<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueMaterialColorName;
use Illuminate\Foundation\Http\FormRequest;

class QuickStoreMaterialColorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:128', new UniqueMaterialColorName],
            'color_code' => ['nullable', 'string', 'max:7', 'regex:/^#?[0-9A-Fa-f]{6}$/'],
            'description' => ['nullable', 'string', 'max:2000'],
        ];
    }
}