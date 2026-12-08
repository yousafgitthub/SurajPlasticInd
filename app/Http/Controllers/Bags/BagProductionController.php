<?php

namespace App\Http\Controllers\Bags;

use App\Http\Controllers\Controller;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Bags\StoreBagProductionRequest;
use App\Models\Mis\BagProduct;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\Person;
use App\Models\Mis\StockMovement;
use App\Services\Mis\Bags\BagProductionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BagProductionController extends Controller
{
    public function __construct(private readonly BagProductionService $batches) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'product_id', 'hall_id', 'machine_id', 'status', 'from', 'to', 'sort', 'dir']);

        return Inertia::render('bags/production', [
            'batches' => $this->batches->paginate($filters),
            'summaries' => $this->batches->postedSummaries(),
            'filters' => $filters,
            'products' => $this->productOptions(false),
            'halls' => $this->hallOptions(),
            'machines' => $this->machineOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('bags/production/new', [
            'batch' => null,
            'danaLots' => $this->batches->danaLotOptions(),
            'products' => $this->productOptions(true),
            'halls' => $this->hallOptions(),
            'machines' => $this->machineOptions(),
            'operators' => $this->operatorOptions(),
        ]);
    }

    public function store(StoreBagProductionRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(BagProductionBatch $batch): Response
    {
        $ref = (string) $batch->id;

        return Inertia::render('bags/production/id', [
            'batch' => $this->batches->transformBatch($batch),
            'movements' => StockMovement::query()
                ->where('reference_type', 'bag_production')
                ->where('reference_id', $ref)
                ->orderBy('id')
                ->get(['id', 'movement_type', 'qty_kg', 'note', 'occurred_at'])
                ->map(fn (StockMovement $move) => [
                    'id' => $move->id,
                    'type' => $move->movement_type,
                    'qtyKg' => (float) $move->qty_kg,
                    'note' => $move->note,
                    'occurredAt' => $move->occurred_at?->toIso8601String(),
                ]),
        ]);
    }

    public function edit(BagProductionBatch $batch): Response|RedirectResponse
    {
        if ($batch->status->value !== 'draft') {
            return redirect()->route('bags.production.show', $batch);
        }

        $batch->load('inputs');

        return Inertia::render('bags/production/id/edit', [
            'batch' => $this->batches->transformBatch($batch),
            'danaLots' => $this->batches->danaLotOptions($batch),
            'products' => $this->productOptions(true),
            'halls' => $this->hallOptions(),
            'machines' => $this->machineOptions(),
            'operators' => $this->operatorOptions(),
        ]);
    }

    public function update(StoreBagProductionRequest $request, BagProductionBatch $batch): RedirectResponse
    {
        return $this->persist($request, $batch);
    }

    public function post(BagProductionBatch $batch): RedirectResponse
    {
        try {
            $this->batches->post($batch->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['batch' => $e->getMessage()]);
        }

        return redirect()->route('bags.production.show', $batch)->with('status', 'Bag batch posted.');
    }

    public function cancel(BagProductionBatch $batch): RedirectResponse
    {
        try {
            $this->batches->cancel($batch->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['batch' => $e->getMessage()]);
        }

        return redirect()->route('bags.production.show', $batch)->with('status', 'Bag batch cancelled.');
    }

    private function persist(StoreBagProductionRequest $request, ?BagProductionBatch $batch): RedirectResponse
    {
        try {
            $saved = $this->batches->saveDraft($batch, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->batches->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('bags.production.show', $saved)
            ->with('status', $request->boolean('post') ? 'Bag batch posted.' : 'Draft saved.');
    }

    /** @return list<array<string, mixed>> */
    private function productOptions(bool $activeOnly): array
    {
        $query = BagProduct::query()->orderBy('name');
        if ($activeOnly) {
            $query->where('is_active', true);
        }

        return $query->get(['id', 'name', 'is_active'])
            ->map(fn (BagProduct $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'active' => (bool) $product->is_active,
            ])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function hallOptions(): array
    {
        return Hall::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])
            ->map(fn (Hall $hall) => ['id' => $hall->id, 'name' => $hall->name])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function machineOptions(): array
    {
        return Machine::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'hall_id'])
            ->map(fn (Machine $machine) => [
                'id' => $machine->id,
                'name' => $machine->name,
                'hallId' => $machine->hall_id,
            ])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function operatorOptions(): array
    {
        return Person::query()
            ->whereHas('roles', fn ($q) => $q->where('role', 'worker'))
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
