<?php

namespace Tests\Unit;

use App\Support\AuthRedirect;
use PHPUnit\Framework\TestCase;

class AuthRedirectTest extends TestCase
{
    public function test_sw_js_is_not_safe_intended_url(): void
    {
        $this->assertFalse(AuthRedirect::isSafeAppPath('/sw.js'));
        $this->assertFalse(AuthRedirect::isSafeAppPath('http://127.0.0.1:8000/sw.js'));
    }

    public function test_dashboard_path_is_safe(): void
    {
        $this->assertTrue(AuthRedirect::isSafeAppPath('/'));
        $this->assertTrue(AuthRedirect::isSafeAppPath('/sales/invoices'));
    }
}