<?php

namespace App\Http\Controllers\Bags;

use App\Http\Controllers\Controller;
use App\Models\Mis\BagProduct;
use App\Services\Mis\Bags\BagProductionService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FinishedStockController extends Controller
{
    public function __construct(private readonly BagProductionService $bags) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'product_id', 'lot_id', 'tab']);
        $lotId = (int) ($filters['lot_id'] ?? 0);

        return Inertia::render('bags/finished', [
            'lots' => $this->bags->paginateFinishedLots($filters),
            'summaries' => $this->bags->finishedSummaries(),
            'products' => $this->productOptions(),
            'productRows' => $this->bags->productStockRows(),
            'movements' => $this->bags->paginateFinishedMovements($filters),
            'selectedLotMoves' => $lotId > 0 ? $this->bags->lotMovements($lotId) : [],
            'filters' => $filters,
        ]);
    }

    /** @return list<array<string, mixed>> */
    private function productOptions(): array
    {
        return BagProduct::query()->orderBy('name')->get(['id', 'name'])
            ->map(fn (BagProduct $product) => ['id' => $product->id, 'name' => $product->name])
            ->all();
    }
}
