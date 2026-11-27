<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Models\Mis\Person;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PersonController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string'],
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', Rule::in(['raw_supplier', 'dana_supplier', 'customer', 'worker'])],
        ]);

        $person = Person::query()->create([
            'name' => trim($data['name']),
            'phone' => trim($data['phone'] ?? ''),
            'notes' => trim($data['notes'] ?? ''),
        ]);
        foreach ($data['roles'] as $role) {
            $person->roles()->create(['role' => $role]);
        }

        return back()->with('status', 'Person saved.')->with('createdPersonId', $person->id);
    }

    public function update(Request $request, Person $person): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string'],
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', Rule::in(['raw_supplier', 'dana_supplier', 'customer', 'worker'])],
        ]);

        $person->update([
            'name' => trim($data['name']),
            'phone' => trim($data['phone'] ?? ''),
            'notes' => trim($data['notes'] ?? ''),
        ]);
        $person->roles()->delete();
        foreach ($data['roles'] as $role) {
            $person->roles()->create(['role' => $role]);
        }

        return back()->with('status', 'Person updated.');
    }
}