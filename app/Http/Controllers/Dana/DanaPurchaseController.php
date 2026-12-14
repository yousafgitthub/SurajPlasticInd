<?php

namespace App\Http\Controllers\Dana;

use App\Http\Controllers\Controller;
use App\Support\Mis\MasterDataCatalog;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Dana\StoreDanaPurchaseRequest;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\Mis\StockMovement;
use App\Services\Mis\Dana\DanaPurchaseService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DanaPurchaseController extends Controller
{
    public function __construct(private readonly DanaPurchaseService $purchases) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'status', 'from', 'to']);

        return Inertia::render('dana/purchases', [
            'purchases' => $this->purchases->paginate($filters),
            'summaries' => $this->purchases->postedSummaries(),
            'filters' => $filters,
            'people' => $this->supplierOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('dana/purchases/new', [
            'purchase' => null,
            'people' => $this->supplierOptions(),
            'categories' => $this->categoryOptions(),
            'colors' => MasterDataCatalog::colorOptions(),
        ]);
    }

    public function store(StoreDanaPurchaseRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(DanaPurchase $purchase): Response
    {
        $ref = (string) $purchase->id;

        return Inertia::render('dana/purchases/id', [
            'purchase' => $this->purchases->transform($purchase),
            'movements' => StockMovement::query()
                ->where('reference_type', 'dana_purchase')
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
                ->where('reference_type', 'dana_purchase')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['entry_type', 'amount', 'note']),
        ]);
    }

    public function edit(DanaPurchase $purchase): Response|RedirectResponse
    {
        if ($purchase->status->value !== 'draft') {
            return redirect()->route('dana.purchases.show', $purchase);
        }

        return Inertia::render('dana/purchases/id/edit', [
            'purchase' => $this->purchases->transform($purchase),
            'people' => $this->supplierOptions(),
            'categories' => $this->categoryOptions(),
            'colors' => MasterDataCatalog::colorOptions(),
        ]);
    }

    public function update(StoreDanaPurchaseRequest $request, DanaPurchase $purchase): RedirectResponse
    {
        return $this->persist($request, $purchase);
    }

    public function post(DanaPurchase $purchase): RedirectResponse
    {
        try {
            $this->purchases->post($purchase->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['purchase' => $e->getMessage()]);
        }

        return redirect()->route('dana.purchases.show', $purchase)->with('status', 'Dana purchase posted.');
    }

    public function cancel(DanaPurchase $purchase): RedirectResponse
    {
        try {
            $this->purchases->cancel($purchase->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['purchase' => $e->getMessage()]);
        }

        return redirect()->route('dana.purchases.show', $purchase)->with('status', 'Dana purchase cancelled.');
    }

    public function storePerson(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
        ]);
        $person = app(\App\Services\Mis\People\PersonService::class)
            ->findOrCreateWithRole($data['name'], $data['phone'] ?? '', 'dana_supplier');

        return back()->with('status', 'Person added.')->with('createdPersonId', $person->id);
    }

    private function persist(StoreDanaPurchaseRequest $request, ?DanaPurchase $purchase): RedirectResponse
    {
        try {
            $saved = $this->purchases->saveDraft($purchase, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->purchases->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('dana.purchases.show', $saved)
            ->with('status', $request->boolean('post') ? 'Dana purchase posted.' : 'Draft saved.');
    }

    /** @return list<array<string, mixed>> */
    private function supplierOptions(): array
    {
        return Person::query()
            ->whereHas('roles', fn ($q) => $q->where('role', 'dana_supplier'))
            ->orderBy('name')
            ->get(['id', 'name', 'phone'])
            ->map(fn (Person $person) => ['id' => $person->id, 'name' => $person->name, 'phone' => $person->phone])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function categoryOptions(): array
    {
        return DanaCategory::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get()
            ->map(fn (DanaCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'kind' => $category->kind,
                'defaultColor' => $category->default_color,
                'createsDanaStock' => (bool) $category->creates_dana_stock,
                'kgPerBag' => $category->bagModeKgPerBag(),
                'isActive' => (bool) $category->is_active,
            ])
            ->all();
    }
}
