<?php

namespace App\Http\Controllers\RawPlastic;

use App\Http\Controllers\Controller;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\SortingBatch;
use App\Services\Mis\PlasticSortingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlasticSortingController extends Controller
{
    public function __construct(private readonly PlasticSortingService $sorting) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'status', 'page']);

        return Inertia::render('raw-material/sorting', [
            'unsortedLots' => $this->sorting->unsortedLots(),
            'categories' => $this->categoryOptions(),
            'history' => $this->sorting->history($filters),
            'filters' => $filters,
            'dataSource' => 'mysql',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $payload = $request->validate([
            'batch_date' => ['required', 'date'],
            'source_lot_id' => ['required', 'integer', 'exists:mis_stock_lots,id'],
            'hall' => ['nullable', 'string', 'max:64'],
            'operator' => ['nullable', 'string', 'max:128'],
            'notes' => ['nullable', 'string'],
            'input_kg' => ['required', 'numeric', 'min:0.001'],
            'unsorted_remainder_kg' => ['nullable', 'numeric', 'min:0'],
            'outputs' => ['required', 'array'],
            'outputs.*.category_id' => ['required', 'integer', 'exists:mis_material_categories,id'],
            'outputs.*.color' => ['required', 'string', 'max:64'],
            'outputs.*.qty_kg' => ['required', 'numeric', 'min:0'],
            'post' => ['sometimes', 'boolean'],
        ]);

        try {
            $saved = $this->sorting->save(null, $payload, (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->sorting->post($saved->id);
            }
        } catch (\InvalidArgumentException $e) {
            return back()->withErrors(['form' => $e->getMessage()])->withInput();
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => $e->getMessage()])->withInput();
        }

        return redirect()->route('sorting.index', ['batch' => $saved->id])
            ->with('status', $request->boolean('post') ? 'Sorting batch posted.' : 'Sorting draft saved.');
    }

    public function cancel(SortingBatch $batch): RedirectResponse
    {
        try {
            $this->sorting->cancel($batch->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['sorting' => $e->getMessage()]);
        }

        return back()->with('status', 'Sorting batch cancelled.');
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
}