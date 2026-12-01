<?php

namespace Tests\Unit;

use App\Database\ConfigureSharedMysqlSchema;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ConfigureSharedMysqlSchemaTest extends TestCase
{
    #[Test]
    public function default_string_length_stays_within_utf8mb4_single_column_index_budget(): void
    {
        $length = ConfigureSharedMysqlSchema::defaultStringLength();
        $this->assertLessThanOrEqual(191, $length);
        $this->assertGreaterThanOrEqual(64, $length);
        $this->assertLessThanOrEqual(1000, $length * 4);
    }

    #[Test]
    public function indexed_string_length_keeps_typical_three_column_index_under_host_limit(): void
    {
        $length = ConfigureSharedMysqlSchema::indexedStringLength();
        $estimatedBytes = ($length * 4 * 2) + 16;
        $this->assertLessThanOrEqual(1000, $estimatedBytes);
    }
}