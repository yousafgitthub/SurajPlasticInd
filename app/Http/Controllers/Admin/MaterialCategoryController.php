<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMaterialCategoryRequest;
use App\Http\Requests\Admin\UpdateMaterialCategoryRequest;
use App\Models\Mis\MaterialCategory;
use App\Support\Mis\MasterDataCatalog;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class MaterialCategoryController extends Controller
{
    public function index(): Response
    {
        $categories = MaterialCategory::query()
            ->orderBy('name')
            ->get(['id', 'name', 'description', 'is_unsorted_bucket', 'is_active', 'created_at'])
            ->map(fn (MaterialCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'description' => $category->description,
                'is_unsorted_bucket' => $category->is_unsorted_bucket,
                'is_active' => $category->is_active,
                'in_use' => MasterDataCatalog::categoryInUse($category->id),
            ]);

        return Inertia::render('Admin/MaterialCategories/Index', [
            'categories' => $categories,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/MaterialCategories/Form');
    }

    public function store(StoreMaterialCategoryRequest $request): RedirectResponse
    {
        MaterialCategory::query()->create([
            'name' => $request->string('name')->toString(),
            'description' => $request->string('description')->toString() ?: null,
            'is_unsorted_bucket' => $request->boolean('is_unsorted_bucket'),
            'is_active' => $request->boolean('is_active', true),
        ]);

        return redirect()->route('admin.material-categories.index')->with('status', 'Category created.');
    }

    public function edit(MaterialCategory $category): Response
    {
        return Inertia::render('Admin/MaterialCategories/Form', [
            'category' => [
                'id' => $category->id,
                'name' => $category->name,
                'description' => $category->description,
                'is_unsorted_bucket' => $category->is_unsorted_bucket,
                'is_active' => $category->is_active,
                'in_use' => MasterDataCatalog::categoryInUse($category->id),
            ],
        ]);
    }

    public function update(UpdateMaterialCategoryRequest $request, MaterialCategory $category): RedirectResponse
    {
        $category->name = $request->string('name')->toString();
        $category->description = $request->string('description')->toString() ?: null;
        $category->is_unsorted_bucket = $request->boolean('is_unsorted_bucket');
        $category->is_active = $request->boolean('is_active', true);
        $category->save();

        return redirect()->route('admin.material-categories.index')->with('status', 'Category updated.');
    }
}