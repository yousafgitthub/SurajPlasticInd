<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payroll\StorePayrollRequest;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Services\Mis\Payroll\PayrollService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PayrollController extends Controller
{
    public function __construct(private readonly PayrollService $payroll) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'status', 'from', 'to']);

        return Inertia::render('people/payroll', [
            'payrolls' => $this->payroll->paginate($filters),
            'summaries' => $this->payroll->postedSummaries(),
            'filters' => $filters,
            'people' => $this->workerOptions(),
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('people/payroll/new', [
            'payroll' => null,
            'prefillPersonId' => $request->integer('person') ?: null,
            'people' => $this->workerOptions(),
        ]);
    }

    public function store(StorePayrollRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(PayrollDocument $payroll): Response
    {
        return Inertia::render('people/payroll/id', [
            'payroll' => $this->payroll->transform($payroll),
            'khata' => KhataEntry::query()
                ->where('reference_type', 'payroll')
                ->where('reference_id', (string) $payroll->id)
                ->orderBy('id')
                ->get(['entry_type', 'amount', 'note']),
        ]);
    }

    public function edit(PayrollDocument $payroll): Response|RedirectResponse
    {
        if ($payroll->status->value !== 'draft') {
            return redirect()->route('people.payroll.show', $payroll);
        }

        return Inertia::render('people/payroll/id/edit', [
            'payroll' => $this->payroll->transform($payroll),
            'people' => $this->workerOptions(),
        ]);
    }

    public function update(StorePayrollRequest $request, PayrollDocument $payroll): RedirectResponse
    {
        return $this->persist($request, $payroll);
    }

    public function post(PayrollDocument $payroll): RedirectResponse
    {
        try {
            $this->payroll->post($payroll->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['payroll' => MisUserMessage::from($e)]);
        }

        return redirect()->route('people.payroll.show', $payroll)->with('status', 'Payroll posted.');
    }

    public function cancel(PayrollDocument $payroll): RedirectResponse
    {
        try {
            $this->payroll->cancel($payroll->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['payroll' => MisUserMessage::from($e)]);
        }

        return redirect()->route('people.payroll.show', $payroll)->with('status', 'Payroll cancelled.');
    }

    private function persist(StorePayrollRequest $request, ?PayrollDocument $payroll): RedirectResponse
    {
        try {
            $saved = $this->payroll->saveDraft($payroll, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->payroll->post($saved->id);
            }
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.payroll.show', $saved)
            ->with('status', $request->boolean('post') ? 'Payroll posted.' : 'Draft saved.');
    }

    /**
     * @return list<array{id: int, name: string, phone: string}>
     */
    private function workerOptions(): array
    {
        return Person::query()
            ->whereHas('roles', fn ($query) => $query->where('role', 'worker'))
            ->orderBy('name')
            ->get(['id', 'name', 'phone'])
            ->map(fn (Person $person) => [
                'id' => $person->id,
                'name' => $person->name,
                'phone' => $person->phone,
            ])
            ->all();
    }
}
