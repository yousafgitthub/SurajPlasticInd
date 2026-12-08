<?php

use App\Models\Mis\StockLot;
use App\Support\Mis\StockLotIdentity;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mis_stock_lots', 'lot_identity')) {
            Schema::table('mis_stock_lots', function (Blueprint $table) {
                $table->string('lot_identity', 64)->nullable()->after('legacy_id');
            });
        }

        StockLot::query()
            ->orderBy('id')
            ->each(function (StockLot $lot): void {
                $hash = StockLotIdentity::fromLot($lot);
                if ($lot->lot_identity !== $hash) {
                    $lot->lot_identity = $hash;
                    $lot->saveQuietly();
                }
            });

        $duplicates = DB::table('mis_stock_lots')
            ->select('lot_identity', DB::raw('COUNT(*) as aggregate'), DB::raw('GROUP_CONCAT(id) as lot_ids'))
            ->whereNotNull('lot_identity')
            ->groupBy('lot_identity')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        if ($duplicates->isNotEmpty()) {
            $summary = $duplicates
                ->map(fn ($row) => $row->lot_identity.' (lot ids '.$row->lot_ids.')')
                ->implode('; ');

            throw new \RuntimeException(
                'Duplicate stock lot identities found. Unique index was not applied. Review without merging or deleting: '.$summary
            );
        }

        $indexes = Schema::getIndexes('mis_stock_lots');
        $hasUnique = collect($indexes)->contains(function (array $index): bool {
            return ($index['unique'] ?? false) && in_array('lot_identity', $index['columns'] ?? [], true);
        });

        if (! $hasUnique) {
            Schema::table('mis_stock_lots', function (Blueprint $table) {
                $table->unique('lot_identity', 'mis_stock_lots_identity_unique');
            });
        }
    }
};
