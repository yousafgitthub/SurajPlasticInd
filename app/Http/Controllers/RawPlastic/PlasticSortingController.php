<?php

namespace App\Http\Controllers\RawPlastic;

use App\Http\Controllers\Controller;
use App\Http\Requests\RawPlastic\StorePlasticSortingRequest;
use App\Support\Mis\MisUserMessage;
use App\Models\Mis\SortingBatch;
use App\Support\Mis\MasterDataCatalog;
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
            'categories' => MasterDataCatalog::categoryOptions(),
            'colors' => MasterDataCatalog::colorOptions(),
            'history' => $this->sorting->history($filters),
            'filters' => $filters,
            'dataSource' => 'mysql',
        ]);
    }

    public function store(StorePlasticSortingRequest $request): RedirectResponse
    {
        $payload = $request->validated();

        try {
            $saved = $this->sorting->save(null, $payload, (int) $request->user()->id);
            if ($request->boolean('post')) {
                $saved = $this->sorting->post($saved->id);
            }
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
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

}