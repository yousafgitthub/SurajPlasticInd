<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class NavigationTest extends TestCase
{
    public function test_sidebar_source_does_not_include_frontend_website_item(): void
    {
        $source = file_get_contents(dirname(__DIR__, 2).'/resources/js/lib/navigation.ts');

        $this->assertIsString($source);
        $this->assertStringNotContainsString('Frontend Website', $source);
        $this->assertStringNotContainsString('"/website"', $source);
        $this->assertStringContainsString('Website Enquiries', $source);
    }
}
