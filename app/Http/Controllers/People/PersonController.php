<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Http\Requests\People\StorePersonRequest;
use App\Models\Mis\Person;
use App\Services\Mis\People\PersonService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;

class PersonController extends Controller
{
    public function __construct(private readonly PersonService $people) {}

    public function store(StorePersonRequest $request): RedirectResponse
    {
        try {
            $person = $this->people->save(
                null,
                $request->string('name')->toString(),
                $request->string('phone')->toString(),
                $request->input('roles', []),
                false,
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return back()
            ->with('status', 'Person saved.')
            ->with('createdPersonId', $person->id);
    }

    public function update(StorePersonRequest $request, Person $person): RedirectResponse
    {
        try {
            $this->people->save(
                $person,
                $request->string('name')->toString(),
                $request->string('phone')->toString(),
                $request->input('roles', []),
                true,
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return back()->with('status', 'Person updated.');
    }
}
