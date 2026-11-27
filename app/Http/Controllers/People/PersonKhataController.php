<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PersonKhataController extends Controller
{
    public function index(Request $request): Response
    {
        $role = $request->get('role');
        $personId = $request->get('person');

        $peopleQuery = Person::query()->with('roles')->orderBy('name');
        if ($role) {
            $peopleQuery->whereHas('roles', fn ($q) => $q->where('role', $role));
        }

        $people = $peopleQuery
            ->paginate(20)
            ->withQueryString()
            ->through(function (Person $person) {
                $balance = KhataEntry::query()
                    ->where('person_id', $person->id)
                    ->selectRaw(
                        'COALESCE(SUM(CASE
                            WHEN entry_type IN ("payable","receivable") THEN amount
                            WHEN entry_type IN ("payment","receipt") THEN -amount
                            ELSE 0 END), 0) as balance',
                    )
                    ->value('balance');

                return [
                    'id' => $person->id,
                    'name' => $person->name,
                    'phone' => $person->phone,
                    'roles' => $person->roles->pluck('role')->all(),
                    'balance' => (float) $balance,
                ];
            });

        $ledger = null;
        if ($personId) {
            $person = Person::query()->with('roles')->find($personId);
            if ($person) {
                $ledger = [
                    'person' => [
                        'id' => $person->id,
                        'name' => $person->name,
                        'phone' => $person->phone,
                        'roles' => $person->roles->map(fn ($r) => ['role' => $r->role])->all(),
                    ],
                    'entries' => KhataEntry::query()
                        ->where('person_id', $person->id)
                        ->orderByDesc('entry_date')
                        ->orderByDesc('id')
                        ->paginate(25)
                        ->withQueryString()
                        ->through(fn (KhataEntry $entry) => [
                            'id' => $entry->id,
                            'entry_date' => $entry->entry_date->format('Y-m-d'),
                            'entry_type' => $entry->entry_type,
                            'amount' => (float) $entry->amount,
                            'note' => $entry->note,
                            'reference_type' => $entry->reference_type,
                        ]),
                ];
            }
        }

        return Inertia::render('people/khata', [
            'people' => $people,
            'ledger' => $ledger,
            'filters' => ['role' => $role, 'person' => $personId],
            'dataSource' => 'mysql',
        ]);
    }
}