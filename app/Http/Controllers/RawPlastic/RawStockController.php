<?php

namespace App\Http\Controllers\RawPlastic;

use App\Http\Controllers\Controller;
use App\Models\Mis\StockLot;
use App\Support\Mis\MisMath;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RawStockController extends Controller
{
    public function index(Request $request): Response
    {
        $sort = $request->get('sorted', 'all');
        $query = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->with(['person:id,name', 'category:id,name']);

        if ($sort === 'sorted') {
            $query->where('sorted_state', 'sorted');
        } elseif ($sort === 'unsorted') {
            $query->where('sorted_state', 'unsorted');
        }

        $lots = $query->orderByDesc('last_movement_at')->paginate(20)->withQueryString();

        $totals = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->selectRaw('sorted_state, SUM(available_kg) as kg')
            ->groupBy('sorted_state')
            ->pluck('kg', 'sorted_state');

        return Inertia::render('raw-material/stock', [
            'lots' => $lots->through(fn (StockLot $lot) => [
                'id' => $lot->id,
                'personName' => $lot->person?->name,
                'categoryName' => $lot->category?->name,
                'color' => $lot->color,
                'sortedState' => $lot->sorted_state,
                'availableKg' => (float) $lot->available_kg,
                'avgRate' => (float) $lot->avg_rate,
                'sourceReceiptId' => $lot->source_receipt_id,
                'lastMovementAt' => $lot->last_movement_at?->toIso8601String(),
            ]),
            'totals' => [
                'sortedKg' => (float) ($totals['sorted'] ?? 0),
                'unsortedKg' => (float) ($totals['unsorted'] ?? 0),
            ],
            'filterSorted' => $sort,
            'dataSource' => 'mysql',
        ]);
    }
}