<?php

namespace App\Http\Requests\Mis;

use App\Rules\UniqueMachineName;
use Illuminate\Foundation\Http\FormRequest;

class QuickStoreMachineRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('name')) {
            $this->merge(['name' => trim((string) $this->input('name'))]);
        }
    }

    public function rules(): array
    {
        return [
            'hall_id' => ['required', 'integer', 'exists:mis_halls,id'],
            'name' => ['required', 'string', 'max:128', new UniqueMachineName((int) $this->input('hall_id'))],
        ];
    }
}
