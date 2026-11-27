<?php

namespace App\Http\Controllers\RawPlastic;

use App\Http\Controllers\Controller;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Services\Mis\PlasticReceiptService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlasticReceiptController extends Controller
{
    public function __construct(private readonly PlasticReceiptService $receipts) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'person_id', 'status', 'from', 'to', 'category_id', 'sort', 'dir']);

        return Inertia::render('raw-material/receiving', [
            'receipts' => $this->receipts->paginate($filters),
            'filters' => $filters,
            'people' => $this->supplierOptions(),
            'categories' => $this->categoryOptions(),
            'dataSource' => 'mysql',
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('raw-material/receiving/new', [
            'receipt' => null,
            'people' => $this->supplierOptions(),
            'categories' => $this->categoryOptions(),
            'dataSource' => 'mysql',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(PlasticReceipt $receipt): Response
    {
        $receipt->load(['lines.category', 'person']);
        $ref = (string) $receipt->id;

        return Inertia::render('raw-material/receiving/id', [
            'receipt' => $this->transformReceipt($receipt),
            'lots' => StockLot::query()
                ->where('source_receipt_id', $ref)
                ->where('available_kg', '>', 0.0005)
                ->with('category:id,name')
                ->get()
                ->map(fn ($lot) => [
                    'id' => $lot->id,
                    'category' => $lot->category?->name,
                    'color' => $lot->color,
                    'sorted_state' => $lot->sorted_state,
                    'available_kg' => (float) $lot->available_kg,
                ]),
            'khata' => KhataEntry::query()
                ->where('reference_type', 'plastic_receipt')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['entry_type', 'amount', 'note', 'entry_date']),
            'sortings' => [],
            'dataSource' => 'mysql',
        ]);
    }

    public function edit(PlasticReceipt $receipt): Response|RedirectResponse
    {
        if ($receipt->status->value !== 'draft') {
            return redirect()->route('receipts.show', $receipt);
        }
        $receipt->load(['lines.category', 'person']);

        return Inertia::render('raw-material/receiving/id/edit', [
            'receipt' => $this->transformReceipt($receipt),
            'people' => $this->supplierOptions(),
            'categories' => $this->categoryOptions(),
            'dataSource' => 'mysql',
        ]);
    }

    public function update(Request $request, PlasticReceipt $receipt): RedirectResponse
    {
        return $this->persist($request, $receipt);
    }

    public function post(PlasticReceipt $receipt): RedirectResponse
    {
        try {
            $this->receipts->post($receipt->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['receipt' => $e->getMessage()]);
        }

        return redirect()->route('receipts.show', $receipt)->with('status', 'Receipt posted.');
    }

    public function cancel(PlasticReceipt $receipt): RedirectResponse
    {
        try {
            $this->receipts->cancel($receipt->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['receipt' => $e->getMessage()]);
        }

        return redirect()->route('receipts.show', $receipt)->with('status', 'Receipt cancelled.');
    }

    public function storePerson(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
        ]);
        $person = Person::query()->create([
            'name' => $data['name'],
            'phone' => $data['phone'] ?? '',
        ]);
        $person->roles()->create(['role' => 'raw_supplier']);

        return back()->with('status', 'Person added.')->with('createdPersonId', $person->id);
    }

    private function persist(Request $request, ?PlasticReceipt $receipt): RedirectResponse
    {
        $payload = $request->validate([
            'receipt_date' => ['required', 'date'],
            'person_id' => ['required', 'integer', 'exists:mis_people,id'],
            'vehicle_ref' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.category_id' => ['required', 'integer', 'exists:mis_material_categories,id'],
            'lines.*.color' => ['required', 'string', 'max:64'],
            'lines.*.qty_kg' => ['required', 'numeric', 'min:0.001'],
            'lines.*.rate_per_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ]);

        try {
            $saved = $this->receipts->saveDraft($receipt, $payload, (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->receipts->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => $e->getMessage()])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => $e->getMessage()])->withInput();
        }

        return redirect()->route('receipts.show', $saved)->with('status', $request->boolean('post') ? 'Receipt posted.' : 'Draft saved.');
    }

  /**
   * @return array<int, array<string, mixed>>
   */
    private function supplierOptions(): array
    {
        return Person::query()
            ->select(['mis_people.id', 'mis_people.name', 'mis_people.phone'])
            ->whereHas('roles', fn ($q) => $q->where('role', 'raw_supplier'))
            ->orderBy('name')
            ->get()
            ->map(fn ($p) => ['id' => $p->id, 'name' => $p->name, 'phone' => $p->phone])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
   */
    private function categoryOptions(): array
    {
        return MaterialCategory::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'is_unsorted_bucket'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'isUnsortedBucket' => $c->is_unsorted_bucket,
            ])
            ->all();
    }

    private function transformReceipt(PlasticReceipt $receipt): array
    {
        return [
            'id' => $receipt->id,
            'number' => $receipt->number,
            'date' => $receipt->receipt_date->format('Y-m-d'),
            'personId' => $receipt->person_id,
            'personName' => $receipt->person?->name,
            'vehicleRef' => $receipt->vehicle_ref,
            'notes' => $receipt->notes,
            'totalKg' => (float) $receipt->total_kg,
            'totalAmount' => (float) $receipt->total_amount,
            'paidAmount' => (float) $receipt->paid_amount,
            'outstandingAmount' => (float) $receipt->outstanding_amount,
            'status' => $receipt->status->value,
            'postedAt' => $receipt->posted_at?->toIso8601String(),
            'lines' => $receipt->lines->map(fn ($line) => [
                'id' => $line->id,
                'categoryId' => $line->category_id,
                'categoryName' => $line->category?->name,
                'color' => $line->color,
                'qtyKg' => (float) $line->qty_kg,
                'ratePerKg' => (float) $line->rate_per_kg,
                'amount' => (float) $line->amount,
                'sortedState' => $line->sorted_state,
            ])->values()->all(),
        ];
    }
}