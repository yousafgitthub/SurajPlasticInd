<?php

namespace Tests;

use App\Support\SetupState;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        SetupState::forgetCachedState();
    }
}
