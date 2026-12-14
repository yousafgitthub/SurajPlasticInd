<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePackagingSettingsRequest;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Support\Mis\MisMath;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PackagingController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('Admin/Packaging/Edit', [
            'packaging' => $this->packagingPayload(),
        ]);
    }

    public function update(UpdatePackagingSettingsRequest $request): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data) {
            foreach ($data['bag_products'] ?? [] as $row) {
                $id = (int) ($row['id'] ?? 0);
                if ($id <= 0) {
                    continue;
                }
                $weight = $row['kg_per_bag'] ?? null;
                BagProduct::query()->whereKey($id)->update([
                    'kg_per_bag' => $weight === null ? null : MisMath::roundKg((float) $weight),
                ]);
            }

            foreach ($data['dana_categories'] ?? [] as $row) {
                $id = (int) ($row['id'] ?? 0);
                if ($id <= 0) {
                    continue;
                }
                $weight = $row['kg_per_bag'] ?? null;
                DanaCategory::query()->whereKey($id)->update([
                    'kg_per_bag' => $weight === null ? null : MisMath::roundKg((float) $weight),
                ]);
            }
        });

        return back()->with('status', 'Packaging configuration saved.');
    }

    /**
     * @return array{
     *   bagProducts: list<array{id: int, name: string, kgPerBag: float|null, isActive: bool}>,
     *   danaCategories: list<array{id: int, name: string, kgPerBag: float|null, isActive: bool}>
     * }
     */
    private function packagingPayload(): array
    {
        return [
            'bagProducts' => BagProduct::query()
                ->orderByDesc('is_active')
                ->orderBy('name')
                ->get(['id', 'name', 'kg_per_bag', 'is_active'])
                ->map(fn (BagProduct $product) => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'kgPerBag' => $product->kg_per_bag !== null ? round((float) $product->kg_per_bag, 3) : null,
                    'isActive' => (bool) $product->is_active,
                ])
                ->all(),
            'danaCategories' => DanaCategory::query()
                ->orderByDesc('is_active')
                ->orderBy('name')
                ->get(['id', 'name', 'kg_per_bag', 'is_active'])
                ->map(fn (DanaCategory $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'kgPerBag' => $category->kg_per_bag !== null ? round((float) $category->kg_per_bag, 3) : null,
                    'isActive' => (bool) $category->is_active,
                ])
                ->all(),
        ];
    }
}
