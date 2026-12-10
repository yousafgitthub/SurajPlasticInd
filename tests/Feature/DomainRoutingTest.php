<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\HostContext;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DomainRoutingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'app.url' => 'https://app.newsurajplastic.com',
            'app.public_url' => 'https://newsurajplastic.com',
        ]);
    }

    public function test_www_permanently_redirects_to_apex_and_preserves_path_and_query(): void
    {
        $this->get('https://www.newsurajplastic.com/website/about?ref=nav')
            ->assertStatus(301)
            ->assertRedirect('https://newsurajplastic.com/website/about?ref=nav');
    }

    public function test_www_login_never_renders_the_application_login(): void
    {
        $this->get('https://www.newsurajplastic.com/login')
            ->assertStatus(301)
            ->assertRedirect('https://newsurajplastic.com/login')
            ->assertDontSee('Use your factory account to open the MIS workspace.', false);
    }

    public function test_apex_home_displays_the_public_factory_website(): void
    {
        $this->get('https://newsurajplastic.com/')
            ->assertOk()
            ->assertSee('Quality Plastic Bags. Built for Your Business.', false)
            ->assertSee('Staff login (MIS)', false)
            ->assertSee('https://app.newsurajplastic.com/login', false)
            ->assertDontSee('Use your factory account to open the MIS workspace.', false);
    }

    public function test_apex_login_redirects_to_the_application_host(): void
    {
        $this->get('https://newsurajplastic.com/login')
            ->assertStatus(301)
            ->assertRedirect('https://app.newsurajplastic.com/login');
    }

    public function test_application_root_redirects_guests_to_login(): void
    {
        User::factory()->admin()->create();
        SetupState::forgetCachedState();

        $this->get('https://app.newsurajplastic.com/')
            ->assertRedirect('https://app.newsurajplastic.com/login');
    }

    public function test_application_login_is_available_on_the_app_host(): void
    {
        User::factory()->admin()->create();
        SetupState::forgetCachedState();

        $this->get('https://app.newsurajplastic.com/login')
            ->assertOk()
            ->assertSee('Auth\\/Login', false);
    }

    public function test_legacy_test_host_still_uses_website_prefix_and_mis_login(): void
    {
        User::factory()->admin()->create();
        SetupState::forgetCachedState();

        $this->get('https://test.shopledgerapp.com/website')
            ->assertOk()
            ->assertSee('Quality Plastic Bags. Built for Your Business.', false);

        $this->get('https://test.shopledgerapp.com/')
            ->assertRedirect('https://test.shopledgerapp.com/login');
    }

    public function test_staff_login_url_points_at_the_application_host_when_split(): void
    {
        $this->assertSame('https://app.newsurajplastic.com/login', HostContext::staffLoginUrl());
    }
}
