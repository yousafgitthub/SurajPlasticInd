<?php

namespace App\Http\Controllers\Dana;

use App\Http\Controllers\Controller;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\StockLot;
use App\Support\Mis\MisMath;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DanaInventoryController extends Controller
{
    public function index(Request $request): Response
    {
        $source = $request->get('source', 'all');
        $query = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->with(['person:id,name']);

        if ($source === 'manufactured' || $source === 'purchased') {
            $query->where('dana_source', $source);
        }

        $lots = $query->orderByDesc('last_movement_at')->paginate(20)->withQueryString();
        $categories = DanaCategory::query()->get(['id', 'name'])->keyBy('id');

        $totals = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->selectRaw('dana_source, SUM(available_kg) as kg')
            ->groupBy('dana_source')
            ->pluck('kg', 'dana_source');

        return Inertia::render('dana/inventory', [
            'lots' => $lots->through(fn (StockLot $lot) => [
                'id' => $lot->id,
                'categoryName' => $categories->get($lot->category_id)?->name,
                'color' => $lot->color,
                'source' => $lot->dana_source,
                'personName' => $lot->person?->name,
                'availableKg' => (float) $lot->available_kg,
                'avgRate' => (float) $lot->avg_rate,
            ]),
            'totals' => [
                'manufacturedKg' => (float) ($totals['manufactured'] ?? 0),
                'purchasedKg' => (float) ($totals['purchased'] ?? 0),
            ],
            'filterSource' => $source,
        ]);
    }
}
