<?php

namespace App\Http\Controllers\Dana;

use App\Http\Controllers\Controller;
use App\Support\Mis\MasterDataCatalog;
use App\Support\Mis\MisUserMessage;
use App\Http\Requests\Dana\StoreDanaProductionRequest;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\Person;
use App\Models\Mis\StockMovement;
use App\Services\Mis\Dana\DanaProductionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DanaProductionController extends Controller
{
    public function __construct(private readonly DanaProductionService $batches) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'hall_id', 'machine_id', 'status', 'from', 'to', 'category_id', 'sort', 'dir']);

        return Inertia::render('dana/production', [
            'batches' => $this->batches->paginate($filters),
            'summaries' => $this->batches->postedSummaries(),
            'filters' => $filters,
            'halls' => $this->hallOptions(),
            'machines' => $this->machineOptions(),
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('dana/production/new', [
            'batch' => null,
            'rawLots' => $this->batches->rawLotOptions(),
            'halls' => $this->hallOptions(),
            'operators' => $this->operatorOptions(),
            'categories' => $this->categoryOptions(),
            'colors' => MasterDataCatalog::colorOptions(),
        ]);
    }

    public function store(StoreDanaProductionRequest $request): RedirectResponse
    {
        return $this->persist($request, null);
    }

    public function show(DanaProductionBatch $batch): Response
    {
        $ref = (string) $batch->id;

        return Inertia::render('dana/production/id', [
            'batch' => $this->batches->transformBatch($batch),
            'movements' => StockMovement::query()
                ->where('reference_type', 'dana_production')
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

    public function edit(DanaProductionBatch $batch): Response|RedirectResponse
    {
        if ($batch->status->value !== 'draft') {
            return redirect()->route('dana.production.show', $batch);
        }

        $batch->load('inputs');

        return Inertia::render('dana/production/id/edit', [
            'batch' => $this->batches->transformBatch($batch),
            'rawLots' => $this->batches->rawLotOptions($batch),
            'halls' => $this->hallOptions(),
            'operators' => $this->operatorOptions(),
            'categories' => $this->categoryOptions(),
            'colors' => MasterDataCatalog::colorOptions(),
        ]);
    }

    public function update(StoreDanaProductionRequest $request, DanaProductionBatch $batch): RedirectResponse
    {
        return $this->persist($request, $batch);
    }

    public function post(DanaProductionBatch $batch): RedirectResponse
    {
        try {
            $this->batches->post($batch->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['batch' => $e->getMessage()]);
        }

        return redirect()->route('dana.production.show', $batch)->with('status', 'Dana batch posted.');
    }

    public function cancel(DanaProductionBatch $batch): RedirectResponse
    {
        try {
            $this->batches->cancel($batch->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['batch' => $e->getMessage()]);
        }

        return redirect()->route('dana.production.show', $batch)->with('status', 'Dana batch cancelled.');
    }

    private function persist(StoreDanaProductionRequest $request, ?DanaProductionBatch $batch): RedirectResponse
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
            ->route('dana.production.show', $saved)
            ->with('status', $request->boolean('post') ? 'Dana batch posted.' : 'Draft saved.');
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

    /** @return list<array<string, mixed>> */
    private function categoryOptions(): array
    {
        return DanaCategory::query()->where('is_active', true)->orderBy('name')->get()
            ->map(fn (DanaCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'kind' => $category->kind,
                'defaultColor' => $category->default_color,
                'createsDanaStock' => (bool) $category->creates_dana_stock,
            ])
            ->all();
    }
}
