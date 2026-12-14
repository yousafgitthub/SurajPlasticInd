<?php

namespace App\Http\Controllers\Sales;

use App\Http\Controllers\Controller;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Sales\StoreSalesInvoiceRequest;
use App\Models\Mis\BagProduct;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockMovement;
use App\Services\Mis\Sales\SalesInvoiceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SalesInvoiceController extends Controller
{
    public function __construct(private readonly SalesInvoiceService $invoices) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'status', 'from', 'to', 'product_type']);

        return Inertia::render('sales/invoices', [
            'invoices' => $this->invoices->paginate($filters),
            'summaries' => $this->invoices->postedSummaries(),
            'filters' => $filters,
            'people' => $this->customerOptions(),
        ]);
    }

    public function create(Request $request): Response|RedirectResponse
    {
        $fromOrder = null;
        if ($request->filled('order')) {
            $order = SalesCustomerOrder::query()->find($request->integer('order'));
            if (! $order) {
                return redirect()->route('sales.orders.index');
            }
            if ($order->status->value !== 'posted') {
                return redirect()->route('sales.orders.show', $order)
                    ->with('status', 'Post the order before creating an invoice.');
            }
            $fromOrder = $this->invoices->transformOrderForInvoice($order);
            $remaining = collect($fromOrder['lines'] ?? [])->sum(fn ($line) => (float) $line['remainingKg']);
            if ($remaining <= 0) {
                return redirect()->route('sales.orders.show', $order)
                    ->with('status', 'This order is fully invoiced.');
            }
        }

        return Inertia::render('sales/invoices/new', [
            'invoice' => null,
            'fromOrder' => $fromOrder,
            'people' => $this->customerOptions(),
            'products' => $this->productOptions(),
            'danaOptions' => $this->invoices->danaOptions(),
            'availableByProduct' => $this->invoices->availableByProduct(),
        ]);
    }

    public function store(StoreSalesInvoiceRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(SalesInvoice $invoice): Response
    {
        $ref = (string) $invoice->id;

        return Inertia::render('sales/invoices/id', [
            'invoice' => $this->invoices->transform($invoice),
            'movements' => StockMovement::query()
                ->where('reference_type', 'sale')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['id', 'movement_type', 'qty_kg', 'note'])
                ->map(fn (StockMovement $move) => [
                    'id' => $move->id,
                    'type' => $move->movement_type,
                    'qtyKg' => (float) $move->qty_kg,
                    'note' => $move->note,
                ]),
            'khata' => KhataEntry::query()
                ->where('reference_type', 'sales_invoice')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['entry_type', 'amount', 'note']),
        ]);
    }

    public function edit(SalesInvoice $invoice): Response|RedirectResponse
    {
        if ($invoice->status->value !== 'draft') {
            return redirect()->route('sales.invoices.show', $invoice);
        }

        return Inertia::render('sales/invoices/id/edit', [
            'invoice' => $this->invoices->transform($invoice),
            'fromOrder' => $invoice->order_id
                ? $this->invoices->transformOrderForInvoice($invoice->order, $invoice->id)
                : null,
            'people' => $this->customerOptions(),
            'products' => $this->productOptions(),
            'danaOptions' => $this->invoices->danaOptions(),
            'availableByProduct' => $this->invoices->availableByProduct(),
        ]);
    }

    public function update(StoreSalesInvoiceRequest $request, SalesInvoice $invoice): RedirectResponse
    {
        return $this->persist($request, $invoice);
    }

    public function post(SalesInvoice $invoice): RedirectResponse
    {
        try {
            $this->invoices->post($invoice->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['invoice' => $e->getMessage()]);
        }

        return redirect()->route('sales.invoices.show', $invoice)->with('status', 'Invoice posted.');
    }

    public function cancel(SalesInvoice $invoice): RedirectResponse
    {
        try {
            $this->invoices->cancel($invoice->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['invoice' => $e->getMessage()]);
        }

        return redirect()->route('sales.invoices.show', $invoice)->with('status', 'Invoice cancelled.');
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

    private function persist(StoreSalesInvoiceRequest $request, ?SalesInvoice $invoice): RedirectResponse
    {
        try {
            $saved = $this->invoices->saveDraft($invoice, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->invoices->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('sales.invoices.show', $saved)
            ->with('status', $request->boolean('post') ? 'Invoice posted.' : 'Draft saved.');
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
