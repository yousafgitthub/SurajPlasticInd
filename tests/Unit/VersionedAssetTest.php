<?php

namespace Tests\Unit;

use App\Support\VersionedAsset;
use Tests\TestCase;

class VersionedAssetTest extends TestCase
{
    public function test_appends_filemtime_query_for_existing_public_images(): void
    {
        $path = public_path('images/ns-logo.png');
        $this->assertFileExists($path);

        $url = VersionedAsset::url('images/ns-logo.png');

        $this->assertStringContainsString('images/ns-logo.png?v=', $url);
        $this->assertStringContainsString((string) filemtime($path), $url);
    }
}
