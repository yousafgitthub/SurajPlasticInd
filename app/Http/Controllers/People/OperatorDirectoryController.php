<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OperatorDirectoryController extends Controller
{
    public function index(Request $request): Response
    {
        $q = trim((string) $request->get('q', ''));

        $balances = KhataEntry::query()
            ->select('person_id')
            ->selectRaw(
                "COALESCE(SUM(CASE
                    WHEN entry_type IN ('payable','receivable') THEN amount
                    WHEN entry_type IN ('payment','receipt') THEN -amount
                    ELSE 0 END), 0) as balance",
            )
            ->groupBy('person_id');

        $query = Person::query()
            ->with('roles')
            ->whereHas('roles', fn ($inner) => $inner->where('role', 'worker'))
            ->leftJoinSub($balances, 'khata_balances', 'khata_balances.person_id', '=', 'mis_people.id')
            ->select('mis_people.*')
            ->selectRaw('COALESCE(khata_balances.balance, 0) as khata_balance')
            ->orderBy('mis_people.name');

        if ($q !== '') {
            $query->where(function ($inner) use ($q) {
                $inner->where('mis_people.name', 'like', '%'.$q.'%')
                    ->orWhere('mis_people.phone', 'like', '%'.$q.'%');
            });
        }

        $people = $query
            ->paginate(20)
            ->withQueryString()
            ->through(function (Person $person) {
                return [
                    'id' => $person->id,
                    'name' => $person->name,
                    'phone' => $person->phone,
                    'balance' => (float) $person->getAttribute('khata_balance'),
                ];
            });

        return Inertia::render('people/operators', [
            'people' => $people,
            'filters' => ['q' => $q],
        ]);
    }
}
