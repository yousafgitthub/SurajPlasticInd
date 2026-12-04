<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMaterialColorRequest;
use App\Http\Requests\Admin\UpdateMaterialColorRequest;
use App\Models\Mis\MaterialColor;
use App\Support\Mis\MasterDataCatalog;
use App\Support\Mis\MaterialColorCode;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class MaterialColorController extends Controller
{
    public function index(): Response
    {
        $colors = MaterialColor::query()
            ->orderBy('name')
            ->get(['id', 'name', 'color_code', 'description', 'is_active', 'created_at'])
            ->map(fn (MaterialColor $color) => [
                'id' => $color->id,
                'name' => $color->name,
                'color_code' => $color->color_code,
                'description' => $color->description,
                'is_active' => $color->is_active,
                'in_use' => MasterDataCatalog::colorInUse($color->id),
            ]);

        return Inertia::render('Admin/MaterialColors/Index', [
            'colors' => $colors,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/MaterialColors/Form');
    }

    public function store(StoreMaterialColorRequest $request): RedirectResponse
    {
        MaterialColor::query()->create([
            'name' => $request->string('name')->toString(),
            'color_code' => MaterialColorCode::normalize($request->input('color_code')),
            'description' => $request->string('description')->toString() ?: null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return redirect()->route('admin.material-colors.index')->with('status', 'Color created.');
    }

    public function edit(MaterialColor $color): Response
    {
        return Inertia::render('Admin/MaterialColors/Form', [
            'color' => [
                'id' => $color->id,
                'name' => $color->name,
                'color_code' => $color->color_code,
                'description' => $color->description,
                'is_active' => $color->is_active,
                'in_use' => MasterDataCatalog::colorInUse($color->id),
            ],
        ]);
    }

    public function update(UpdateMaterialColorRequest $request, MaterialColor $color): RedirectResponse
    {
        $color->name = $request->string('name')->toString();
        $color->color_code = MaterialColorCode::normalize($request->input('color_code'));
        $color->description = $request->string('description')->toString() ?: null;
        $color->is_active = $request->boolean('is_active', true);
        $color->save();

        return redirect()->route('admin.material-colors.index')->with('status', 'Color updated.');
    }
}