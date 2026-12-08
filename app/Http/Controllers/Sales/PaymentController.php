<?php

namespace App\Http\Controllers\Sales;

use App\Http\Controllers\Controller;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Sales\StorePaymentRequest;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Services\Mis\People\PersonService;
use App\Services\Mis\Sales\PaymentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function __construct(private readonly PaymentService $payments) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'direction', 'status', 'from', 'to']);

        return Inertia::render('sales/payments', [
            'payments' => $this->payments->paginate($filters),
            'summaries' => $this->payments->postedSummaries(),
            'filters' => $filters,
            'people' => $this->personOptions(),
        ]);
    }

    public function create(Request $request): Response
    {
        $personId = $request->integer('person');
        $direction = $request->get('direction', 'in');
        if (! in_array($direction, ['in', 'out'], true)) {
            $direction = 'in';
        }

        return Inertia::render('sales/payments/new', [
            'payment' => null,
            'people' => $this->personOptions(),
            'openTargets' => $personId > 0 ? $this->payments->openTargets($personId, $direction) : [],
            'prefill' => [
                'personId' => $personId ?: null,
                'invoiceId' => $request->get('invoice'),
                'direction' => $direction,
            ],
        ]);
    }

    public function store(StorePaymentRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(PaymentDocument $payment): Response
    {
        $ref = (string) $payment->id;

        return Inertia::render('sales/payments/id', [
            'payment' => $this->payments->transform($payment),
            'khata' => KhataEntry::query()
                ->where('reference_type', 'payment_doc')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['entry_type', 'amount', 'note']),
        ]);
    }

    public function edit(Request $request, PaymentDocument $payment): Response|RedirectResponse
    {
        if ($payment->status->value !== 'draft') {
            return redirect()->route('sales.payments.show', $payment);
        }

        $personId = $request->integer('person') ?: (int) $payment->person_id;
        $direction = (string) $request->get('direction', $payment->direction);
        if (! in_array($direction, ['in', 'out'], true)) {
            $direction = $payment->direction;
        }

        return Inertia::render('sales/payments/id/edit', [
            'payment' => $this->payments->transform($payment),
            'people' => $this->personOptions(),
            'openTargets' => $personId > 0 ? $this->payments->openTargets($personId, $direction) : [],
            'prefill' => null,
        ]);
    }

    public function update(StorePaymentRequest $request, PaymentDocument $payment): RedirectResponse
    {
        return $this->persist($request, $payment);
    }

    public function post(PaymentDocument $payment): RedirectResponse
    {
        try {
            $this->payments->post($payment->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['payment' => $e->getMessage()]);
        }

        return redirect()->route('sales.payments.show', $payment)->with('status', 'Payment posted.');
    }

    public function cancel(PaymentDocument $payment): RedirectResponse
    {
        try {
            $this->payments->cancel($payment->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['payment' => $e->getMessage()]);
        }

        return redirect()->route('sales.payments.show', $payment)->with('status', 'Payment cancelled.');
    }

    public function storePerson(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(['customer', 'raw_supplier', 'dana_supplier'])],
        ]);
        $person = app(PersonService::class)
            ->findOrCreateWithRole($data['name'], $data['phone'] ?? '', $data['role']);

        return back()->with('status', 'Person added.')->with('createdPersonId', $person->id);
    }

    private function persist(StorePaymentRequest $request, ?PaymentDocument $payment): RedirectResponse
    {
        try {
            $saved = $this->payments->saveDraft($payment, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->payments->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('sales.payments.show', $saved)
            ->with('status', $request->boolean('post') ? 'Payment posted.' : 'Draft saved.');
    }

    /** @return list<array<string, mixed>> */
    private function personOptions(): array
    {
        return Person::query()
            ->whereHas('roles', fn ($q) => $q->whereIn('role', ['customer', 'raw_supplier', 'dana_supplier']))
            ->orderBy('name')
            ->get(['id', 'name', 'phone'])
            ->map(fn (Person $person) => ['id' => $person->id, 'name' => $person->name, 'phone' => $person->phone])
            ->all();
    }
}
