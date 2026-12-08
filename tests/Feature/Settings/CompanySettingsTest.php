<?php

namespace Tests\Feature\Settings;

use App\Models\Mis\AppSetting;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CompanySettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        User::factory()->admin()->create();
        SetupState::forgetCachedState();
    }

    public function test_settings_page_shows_company_fields(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('settings')
                ->where('company.name', 'New Suraj Plastic Industry')
                ->where('company.address', '')
                ->where('company.phone', '')
                ->where('company.receiptLanguage', 'en'));
    }

    public function test_admin_can_save_company_address_and_phone(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->put('/settings', [
                'company_name' => 'New Suraj Plastic Industry',
                'company_address' => 'Shop 12, Industrial Area, Lahore',
                'company_phone' => '0300-1234567',
                'receipt_language' => 'en',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('mis_app_settings', [
            'setting_key' => 'company_address',
            'setting_value' => 'Shop 12, Industrial Area, Lahore',
        ]);
        $this->assertDatabaseHas('mis_app_settings', [
            'setting_key' => 'company_phone',
            'setting_value' => '0300-1234567',
        ]);
    }

    public function test_saved_company_details_are_shared_for_receipts(): void
    {
        $admin = User::factory()->admin()->create();
        AppSetting::query()->create([
            'setting_key' => 'company_address',
            'setting_value' => 'Faisalabad',
        ]);
        AppSetting::query()->create([
            'setting_key' => 'company_phone',
            'setting_value' => '041-1112223',
        ]);

        $this->actingAs($admin)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('company.address', 'Faisalabad')
                ->where('company.phone', '041-1112223'));
    }

    public function test_blank_address_and_phone_are_stored_empty(): void
    {
        $admin = User::factory()->admin()->create();
        AppSetting::query()->create([
            'setting_key' => 'company_address',
            'setting_value' => 'Old address',
        ]);

        $this->actingAs($admin)
            ->put('/settings', [
                'company_name' => 'New Suraj Plastic Industry',
                'company_address' => '   ',
                'company_phone' => '',
                'receipt_language' => 'en',
            ])
            ->assertRedirect();

        $this->assertSame('', AppSetting::query()->where('setting_key', 'company_address')->value('setting_value'));
        $this->assertSame('', AppSetting::query()->where('setting_key', 'company_phone')->value('setting_value'));
    }

    public function test_admin_can_save_public_website_contact_fields(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->put('/settings', [
                'company_name' => 'New Suraj Plastic Industry',
                'company_address' => 'Shop 12, Industrial Area, Lahore',
                'company_phone' => '0300-1234567',
                'company_email' => 'office@example.test',
                'company_whatsapp' => '03001234567',
                'company_hours' => 'Mon–Sat 9:00–18:00',
                'receipt_language' => 'en',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('company.email', 'office@example.test')
                ->where('company.whatsapp', '03001234567')
                ->where('company.hours', 'Mon–Sat 9:00–18:00'));
    }

    public function test_default_receipt_language_is_english(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->get('/sales/invoices')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('company.receiptLanguage', 'en'));
    }

    public function test_admin_can_save_urdu_as_default_receipt_language(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->put('/settings', [
                'company_name' => 'New Suraj Plastic Industry',
                'company_address' => 'Shop 12, Industrial Area, Lahore',
                'company_phone' => '0300-1234567',
                'receipt_language' => 'ur',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('mis_app_settings', [
            'setting_key' => 'receipt_language',
            'setting_value' => 'ur',
        ]);

        $this->actingAs($admin)
            ->get('/sales/invoices')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('company.receiptLanguage', 'ur'));
    }
}
