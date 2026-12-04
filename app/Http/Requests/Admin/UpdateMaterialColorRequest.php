<?php

namespace App\Http\Requests\Admin;

use App\Models\Mis\MaterialColor;
use App\Rules\UniqueMaterialColorName;
use Illuminate\Foundation\Http\FormRequest;

class UpdateMaterialColorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var MaterialColor $color */
        $color = $this->route('color');

        return [
            'name' => ['required', 'string', 'max:128', new UniqueMaterialColorName($color->id)],
            'color_code' => ['nullable', 'string', 'max:7', 'regex:/^#?[0-9A-Fa-f]{6}$/'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['boolean'],
        ];
    }
}