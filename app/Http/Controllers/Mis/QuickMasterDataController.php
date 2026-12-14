<?php

namespace App\Http\Controllers\Mis;

use App\Http\Controllers\Controller;
use App\Http\Requests\Mis\QuickStoreDanaCategoryRequest;
use App\Http\Requests\Mis\QuickStoreExpenseCategoryRequest;
use App\Http\Requests\Mis\QuickStoreExpenseItemRequest;
use App\Http\Requests\Mis\QuickStoreHallRequest;
use App\Http\Requests\Mis\QuickStoreMachineRequest;
use App\Http\Requests\Mis\QuickStoreMaterialCategoryRequest;
use App\Http\Requests\Mis\QuickStoreMaterialColorRequest;
use App\Http\Requests\Mis\QuickStoreOperatorRequest;
use App\Http\Requests\Mis\QuickStoreProductRequest;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\ExpenseItem;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Support\Mis\MaterialColorCode;
use Illuminate\Http\RedirectResponse;

class QuickMasterDataController extends Controller
{
    public function storeMaterialCategory(QuickStoreMaterialCategoryRequest $request): RedirectResponse
    {
        $category = MaterialCategory::query()->create([
            'name' => $request->string('name')->toString(),
            'description' => $request->string('description')->toString() ?: null,
            'is_unsorted_bucket' => $request->boolean('is_unsorted_bucket'),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Category added.')
            ->with('createdCategoryId', $category->id);
    }

    public function storeMaterialColor(QuickStoreMaterialColorRequest $request): RedirectResponse
    {
        $color = MaterialColor::query()->create([
            'name' => $request->string('name')->toString(),
            'color_code' => MaterialColorCode::normalize($request->input('color_code')),
            'description' => $request->string('description')->toString() ?: null,
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Color added.')
            ->with('createdColorId', $color->id);
    }

    public function storeDanaCategory(QuickStoreDanaCategoryRequest $request): RedirectResponse
    {
        $isScrap = $request->string('purpose')->toString() === 'scrap';

        $category = DanaCategory::query()->create([
            'name' => $request->string('name')->toString(),
            'kind' => $isScrap ? 'scrap' : 'washing',
            'default_color' => $isScrap ? 'Scrap' : $request->string('default_color')->toString(),
            'creates_dana_stock' => ! $isScrap,
            'is_active' => true,
        ]);

        return back()
            ->with('status', $isScrap ? 'Scrap type added.' : 'Data type added.')
            ->with('createdDanaCategoryId', $category->id);
    }

    public function storeExpenseCategory(QuickStoreExpenseCategoryRequest $request): RedirectResponse
    {
        $category = ExpenseCategory::query()->create([
            'name' => $request->string('name')->toString(),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Expense category added.')
            ->with('createdExpenseCategoryId', $category->id);
    }

    public function storeExpenseItem(QuickStoreExpenseItemRequest $request): RedirectResponse
    {
        $category = ExpenseCategory::query()->findOrFail($request->integer('category_id'));
        if (! $category->is_active) {
            return back()->withErrors(['category_id' => 'Select an active expense category.']);
        }

        $item = ExpenseItem::query()->create([
            'category_id' => $category->id,
            'name' => $request->string('name')->toString(),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Expense item added.')
            ->with('createdExpenseItemId', $item->id);
    }

    public function storeHall(QuickStoreHallRequest $request): RedirectResponse
    {
        $hall = Hall::query()->create([
            'name' => $request->string('name')->toString(),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Production hall added.')
            ->with('createdHallId', $hall->id);
    }

    public function storeOperator(QuickStoreOperatorRequest $request): RedirectResponse
    {
        $person = app(\App\Services\Mis\People\PersonService::class)->findOrCreateWithRole(
            $request->string('name')->toString(),
            $request->string('phone')->toString(),
            'worker',
        );

        return back()
            ->with('status', 'Operator added.')
            ->with('createdOperatorId', $person->id);
    }

    public function storeProduct(QuickStoreProductRequest $request): RedirectResponse
    {
        $product = BagProduct::query()->create([
            'name' => $request->string('name')->toString(),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Product added.')
            ->with('createdProductId', $product->id);
    }

    public function storeMachine(QuickStoreMachineRequest $request): RedirectResponse
    {
        $machine = Machine::query()->create([
            'hall_id' => $request->integer('hall_id'),
            'name' => $request->string('name')->toString(),
            'is_active' => true,
        ]);

        return back()
            ->with('status', 'Machine added.')
            ->with('createdMachineId', $machine->id);
    }
}