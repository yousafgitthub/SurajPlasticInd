<?php

namespace App\Http\Requests\Admin;

use App\Models\Mis\MaterialColor;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            'name' => ['required', 'string', 'max:128', Rule::unique('mis_material_colors', 'name')->ignore($color->id)],
            'is_active' => ['boolean'],
        ];
    }
}