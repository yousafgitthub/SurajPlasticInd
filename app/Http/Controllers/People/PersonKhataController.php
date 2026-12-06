<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Http\Requests\People\StoreKhataPaymentRequest;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Services\Mis\People\KhataTransactionService;
use App\Services\Mis\Sales\PaymentService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PersonKhataController extends Controller
{
    public function __construct(
        private readonly KhataTransactionService $transactions,
        private readonly PaymentService $payments,
    ) {}

    public function index(Request $request): Response
    {
        $personId = $request->integer('person');
        $q = trim((string) $request->get('q', ''));

        $balances = KhataEntry::query()
            ->select('person_id')
            ->selectRaw(KhataTransactionService::RemainingSql.' as remaining')
            ->selectRaw(KhataTransactionService::TotalSql.' as total')
            ->selectRaw(KhataTransactionService::PaidSql.' as paid')
            ->groupBy('person_id');

        $peopleQuery = Person::query()
            ->leftJoinSub($balances, 'khata_balances', 'khata_balances.person_id', '=', 'mis_people.id')
            ->select('mis_people.id', 'mis_people.name')
            ->selectRaw('COALESCE(khata_balances.remaining, 0) as remaining')
            ->selectRaw('COALESCE(khata_balances.total, 0) as total')
            ->selectRaw('COALESCE(khata_balances.paid, 0) as paid')
            ->orderBy('mis_people.name');
        if ($q !== '') {
            $peopleQuery->where('mis_people.name', 'like', '%'.$q.'%');
        }

        $people = $peopleQuery
            ->paginate(20)
            ->withQueryString()
            ->through(function (Person $person) {
                return [
                    'id' => $person->id,
                    'name' => $person->name,
                    'remaining' => (float) $person->getAttribute('remaining'),
                    'total' => (float) $person->getAttribute('total'),
                ];
            });

        $ledger = null;
        if ($personId > 0) {
            $person = Person::query()->find($personId);
            if ($person) {
                $totals = $this->transactions->totals($person->id);
                $ledger = [
                    'person' => [
                        'id' => $person->id,
                        'name' => $person->name,
                    ],
                    'total' => $totals['total'],
                    'paid' => $totals['paid'],
                    'remaining' => $totals['remaining'],
                    'payments' => $this->transactions->payments($person->id),
                ];
            }
        }

        return Inertia::render('people/khata', [
            'people' => $people,
            'ledger' => $ledger,
            'filters' => ['person' => $personId > 0 ? (string) $personId : '', 'q' => $q],
        ]);
    }

    public function storePayment(StoreKhataPaymentRequest $request, Person $person): RedirectResponse
    {
        try {
            $this->payments->recordForPerson(
                $person->id,
                $request->string('payment_date')->toString(),
                (float) $request->input('amount'),
                (int) $request->user()->id,
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.khata', ['person' => $person->id, 'q' => $request->get('q')])
            ->with('status', 'Payment saved.');
    }
}
