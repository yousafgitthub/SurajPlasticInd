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
        $type = strtolower(trim((string) $request->get('type', 'all')));
        if (! in_array($type, ['all', 'purchases', 'sales', 'payments'], true)) {
            $type = 'all';
        }

        $balances = KhataEntry::query()
            ->select('person_id')
            ->selectRaw(KhataTransactionService::ReceivableRemainingSql.' as receivable_remaining')
            ->selectRaw(KhataTransactionService::PayableRemainingSql.' as payable_remaining')
            ->selectRaw(KhataTransactionService::TotalSql.' as total')
            ->selectRaw(KhataTransactionService::PaidSql.' as paid')
            ->groupBy('person_id')
            ->havingRaw(KhataTransactionService::ReceivableRemainingSql.' > 0 OR '.KhataTransactionService::PayableRemainingSql.' > 0');

        $peopleQuery = Person::query()
            ->joinSub($balances, 'khata_balances', 'khata_balances.person_id', '=', 'mis_people.id')
            ->select('mis_people.id', 'mis_people.name')
            ->selectRaw('khata_balances.receivable_remaining as receivable_remaining')
            ->selectRaw('khata_balances.payable_remaining as payable_remaining')
            ->selectRaw('khata_balances.total as total')
            ->selectRaw('khata_balances.paid as paid')
            ->orderBy('mis_people.name')
            ->orderBy('mis_people.id');
        if ($q !== '') {
            $peopleQuery->where('mis_people.name', 'like', '%'.$q.'%');
        }

        $people = $peopleQuery
            ->paginate(20)
            ->withQueryString()
            ->through(function (Person $person) {
                $receivable = round((float) $person->getAttribute('receivable_remaining'), 2);
                $payable = round((float) $person->getAttribute('payable_remaining'), 2);

                return [
                    'id' => $person->id,
                    'name' => $person->name,
                    'receivableRemaining' => $receivable,
                    'payableRemaining' => $payable,
                    'remaining' => round(max($receivable, 0) + max($payable, 0), 2),
                    'total' => round((float) $person->getAttribute('total'), 2),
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
                    'receivableRemaining' => $totals['receivableRemaining'],
                    'payableRemaining' => $totals['payableRemaining'],
                    'customerAccount' => $totals['customerAccount'],
                    'supplierAccount' => $totals['supplierAccount'],
                    'transactions' => $this->transactions->transactions($person->id, $type),
                    'payments' => $this->transactions->payments($person->id),
                ];
            }
        }

        return Inertia::render('people/khata', [
            'people' => $people,
            'ledger' => $ledger,
            'filters' => [
                'person' => $personId > 0 ? (string) $personId : '',
                'q' => $q,
                'type' => $type,
            ],
        ]);
    }

    public function statement(Request $request, Person $person): Response
    {
        $side = strtolower(trim((string) $request->get('side', 'all')));
        if (! in_array($side, ['all', 'debit', 'credit'], true)) {
            $side = 'all';
        }
        $from = trim((string) $request->get('from', ''));
        $to = trim((string) $request->get('to', ''));

        $statement = $this->transactions->statement($person->id, [
            'side' => $side,
            'from' => $from !== '' ? $from : null,
            'to' => $to !== '' ? $to : null,
        ]);
        $totals = $this->transactions->totals($person->id);

        return Inertia::render('people/khata-statement', [
            'person' => [
                'id' => $person->id,
                'name' => $person->name,
                'phone' => $person->phone ?: null,
            ],
            'generatedAt' => now('Asia/Karachi')->format('Y-m-d H:i'),
            'statement' => $statement,
            'accounts' => [
                'customer' => $totals['customerAccount'],
                'supplier' => $totals['supplierAccount'],
            ],
            'filters' => [
                'side' => $statement['filters']['side'],
                'from' => $statement['filters']['from'] ?? '',
                'to' => $statement['filters']['to'] ?? '',
            ],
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
            ->route('people.khata', [
                'person' => $person->id,
                'q' => $request->get('q'),
                'type' => $request->get('type', 'all'),
            ])
            ->with('status', 'Payment saved.');
    }
}
