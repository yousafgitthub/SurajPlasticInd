<?php

namespace App\Http\Controllers\Sales;

use App\Http\Controllers\Controller;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Sales\StoreSalesOrderRequest;
use App\Models\Mis\BagProduct;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Services\Mis\Sales\SalesInvoiceService;
use App\Services\Mis\Sales\SalesOrderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SalesOrderController extends Controller
{
    public function __construct(
        private readonly SalesOrderService $orders,
        private readonly SalesInvoiceService $invoices,
    ) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'status', 'from', 'to']);

        return Inertia::render('sales/orders', [
            'orders' => $this->orders->paginate($filters),
            'summaries' => $this->orders->postedSummaries(),
            'filters' => $filters,
            'people' => $this->customerOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('sales/orders/new', [
            'order' => null,
            'people' => $this->customerOptions(),
            'products' => $this->productOptions(),
            'danaOptions' => $this->invoices->danaOptions(),
            'availableByProduct' => $this->invoices->availableByProduct(),
        ]);
    }

    public function store(StoreSalesOrderRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(SalesCustomerOrder $order): Response
    {
        return Inertia::render('sales/orders/id', [
            'order' => $this->orders->transform($order),
        ]);
    }

    public function edit(SalesCustomerOrder $order): Response|RedirectResponse
    {
        if ($order->status->value !== 'draft') {
            return redirect()->route('sales.orders.show', $order);
        }

        return Inertia::render('sales/orders/id/edit', [
            'order' => $this->orders->transform($order),
            'people' => $this->customerOptions(),
            'products' => $this->productOptions(),
            'danaOptions' => $this->invoices->danaOptions(),
            'availableByProduct' => $this->invoices->availableByProduct(),
        ]);
    }

    public function update(StoreSalesOrderRequest $request, SalesCustomerOrder $order): RedirectResponse
    {
        return $this->persist($request, $order);
    }

    public function post(SalesCustomerOrder $order): RedirectResponse
    {
        try {
            $this->orders->post($order->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['order' => $e->getMessage()]);
        }

        return redirect()->route('sales.orders.show', $order)->with('status', 'Order posted.');
    }

    public function cancel(SalesCustomerOrder $order): RedirectResponse
    {
        try {
            $this->orders->cancel($order->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['order' => $e->getMessage()]);
        }

        return redirect()->route('sales.orders.show', $order)->with('status', 'Order cancelled.');
    }

    public function storePerson(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
        ]);
        $person = app(\App\Services\Mis\People\PersonService::class)
            ->findOrCreateWithRole($data['name'], $data['phone'] ?? '', 'customer');

        return back()->with('status', 'Person added.')->with('createdPersonId', $person->id);
    }

    private function persist(StoreSalesOrderRequest $request, ?SalesCustomerOrder $order): RedirectResponse
    {
        try {
            $saved = $this->orders->saveDraft($order, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->orders->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('sales.orders.show', $saved)
            ->with('status', $request->boolean('post') ? 'Order posted.' : 'Draft saved.');
    }

    /** @return list<array<string, mixed>> */
    private function customerOptions(): array
    {
        return Person::query()
            ->whereHas('roles', fn ($q) => $q->where('role', 'customer'))
            ->orderBy('name')
            ->get(['id', 'name', 'phone'])
            ->map(fn (Person $person) => ['id' => $person->id, 'name' => $person->name, 'phone' => $person->phone])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function productOptions(): array
    {
        return BagProduct::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'kg_per_bag', 'is_active'])
            ->map(fn (BagProduct $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'kgPerBag' => $product->bagModeKgPerBag(),
                'isActive' => (bool) $product->is_active,
            ])
            ->all();
    }
}
