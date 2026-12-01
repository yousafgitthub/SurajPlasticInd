<?php

namespace Tests\Support;

use App\Models\Mis\MaterialColor;

trait UsesMaterialColors
{
    protected function materialColorId(string $name): int
    {
        return MaterialColor::query()->where('name', $name)->firstOrFail()->id;
    }
}