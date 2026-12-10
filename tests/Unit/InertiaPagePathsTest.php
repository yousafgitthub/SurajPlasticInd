<?php

namespace Tests\Unit;

use Tests\TestCase;

class InertiaPagePathsTest extends TestCase
{
    public function test_inertia_finder_resolves_pascal_case_pages_directory(): void
    {
        $path = app('inertia.view-finder')->find('bags/production');

        $this->assertFileExists($path);
        $this->assertSame('production.tsx', basename($path));
        $this->assertStringContainsString('js'.DIRECTORY_SEPARATOR.'Pages', $path);
    }
}
