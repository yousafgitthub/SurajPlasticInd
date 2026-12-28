<?php

namespace Tests\Feature\Website;

use App\Models\Mis\AppSetting;
use App\Models\Mis\WebsiteEnquiry;
use App\Models\User;
use App\Services\Mis\AppSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class WebsiteEnquiryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'website.contact' => [
                'phone' => null,
                'email' => null,
                'whatsapp' => null,
                'address' => null,
                'hours' => null,
            ],
            'website.quote_inbox' => null,
        ]);
    }

    public function test_public_website_pages_load(): void
    {
        foreach ([
            '/website',
            '/website/about',
            '/website/products',
            '/website/manufacturing',
            '/website/quality',
            '/website/gallery',
            '/website/contact',
            '/website/quote',
        ] as $path) {
            $this->get($path)
                ->assertOk()
                ->assertSee('New Suraj Plastic Industry', false)
                ->assertSee('Plastic bag manufacturing', false);
        }
    }

    public function test_company_contact_details_are_loaded_from_settings(): void
    {
        AppSetting::query()->create(['setting_key' => AppSettingsService::COMPANY_PHONE, 'setting_value' => '041-1234567']);
        AppSetting::query()->create(['setting_key' => AppSettingsService::COMPANY_EMAIL, 'setting_value' => 'factory@example.test']);
        AppSetting::query()->create(['setting_key' => AppSettingsService::COMPANY_WHATSAPP, 'setting_value' => '03001234567']);
        AppSetting::query()->create(['setting_key' => AppSettingsService::COMPANY_ADDRESS, 'setting_value' => 'Industrial Area, Faisalabad']);
        AppSetting::query()->create(['setting_key' => AppSettingsService::COMPANY_HOURS, 'setting_value' => 'Mon–Sat 9:00–18:00']);
        config(['website.contact.phone' => 'env-should-not-win']);

        $response = $this->get('/website/contact')->assertOk();
        $response
            ->assertSee('041-1234567', false)
            ->assertSee('tel:0411234567', false)
            ->assertSee('factory@example.test', false)
            ->assertSee('mailto:factory@example.test', false)
            ->assertSee('03001234567', false)
            ->assertSee('https://wa.me/03001234567', false)
            ->assertSee('Industrial Area, Faisalabad', false)
            ->assertSee('Mon–Sat 9:00–18:00', false)
            ->assertDontSee('env-should-not-win', false);

        $this->get('/website')
            ->assertOk()
            ->assertSee('041-1234567', false)
            ->assertSee('Industrial Area, Faisalabad', false);
    }

    public function test_missing_contact_details_are_hidden(): void
    {
        $response = $this->get('/website/contact')->assertOk();
        $response
            ->assertDontSee('tel:', false)
            ->assertDontSee('mailto:', false)
            ->assertDontSee('wa.me/', false)
            ->assertSee('When phone, email, WhatsApp, address, or hours are saved in Settings', false);

        $this->get('/website')
            ->assertOk()
            ->assertDontSee('Factory contact', false)
            ->assertDontSee('tel:', false);
    }

    public function test_valid_quote_enquiry_is_persisted(): void
    {
        $this->from('/website/quote')
            ->post('/website/quote', $this->validQuote())
            ->assertRedirect(route('website.quote'))
            ->assertSessionHas('quote_success');

        $this->assertDatabaseCount('mis_website_enquiries', 1);
        $this->assertDatabaseHas('mis_website_enquiries', [
            'type' => WebsiteEnquiry::TYPE_QUOTE,
            'customer_name' => 'Ahmed Khan',
            'phone' => '03001234567',
            'email' => null,
            'product_type' => 'shopping_bags',
            'quantity' => '10,000 pieces',
        ]);
    }

    public function test_duplicate_quote_enquiry_is_not_inserted_twice(): void
    {
        $payload = $this->validQuote();

        $this->post('/website/quote', $payload)->assertRedirect(route('website.quote'));
        $this->post('/website/quote', $payload)->assertRedirect(route('website.quote'));

        $this->assertDatabaseCount('mis_website_enquiries', 1);
    }

    public function test_honeypot_quote_is_not_persisted(): void
    {
        $this->post('/website/quote', $this->validQuote(['website' => 'http://spam.test']))
            ->assertRedirect(route('website.quote'))
            ->assertSessionHas('quote_success');

        $this->assertDatabaseCount('mis_website_enquiries', 0);
    }

    public function test_invalid_quote_enquiry_is_rejected(): void
    {
        $this->from('/website/quote')
            ->post('/website/quote', [
                'customer_name' => '',
                'phone' => '',
                'email' => 'not-an-email',
            ])
            ->assertRedirect(route('website.quote'))
            ->assertSessionHasErrors(['customer_name', 'phone', 'email', 'product_type']);

        $this->assertDatabaseCount('mis_website_enquiries', 0);
    }

    public function test_valid_contact_enquiry_is_persisted(): void
    {
        $this->from('/website/contact')
            ->post('/website/contact', [
                'name' => 'Sara Ali',
                'phone' => '041-7654321',
                'message' => 'Please call about printed bags.',
            ])
            ->assertRedirect(route('website.contact'))
            ->assertSessionHas('contact_success');

        $this->assertDatabaseHas('mis_website_enquiries', [
            'type' => WebsiteEnquiry::TYPE_CONTACT,
            'customer_name' => 'Sara Ali',
            'phone' => '041-7654321',
            'message' => 'Please call about printed bags.',
        ]);
    }

    public function test_invalid_contact_enquiry_is_rejected(): void
    {
        $this->from('/website/contact')
            ->post('/website/contact', [
                'name' => '',
                'phone' => '',
                'email' => 'bad',
                'message' => '',
            ])
            ->assertRedirect(route('website.contact'))
            ->assertSessionHasErrors(['name', 'phone', 'email', 'message']);

        $this->assertDatabaseCount('mis_website_enquiries', 0);
    }

    public function test_public_form_throttling_works(): void
    {
        RateLimiter::clear('Illuminate\Routing\Middleware\ThrottleRequests');

        $payload = $this->validQuote();
        for ($i = 0; $i < 5; $i++) {
            $this->post('/website/quote', array_merge($payload, [
                'customer_name' => 'Ahmed Khan '.$i,
            ]))->assertRedirect(route('website.quote'));
        }

        $this->post('/website/quote', array_merge($payload, [
            'customer_name' => 'Ahmed Khan 6',
        ]))->assertStatus(429);
    }

    public function test_guests_cannot_access_enquiries(): void
    {
        User::factory()->admin()->create();

        $this->get('/enquiries')->assertRedirect(route('login'));
    }

    public function test_staff_can_mark_enquiry_as_spam_and_hide_it_from_the_review_list(): void
    {
        User::factory()->admin()->create();
        $staff = User::factory()->create();

        $this->post('/website/quote', $this->validQuote())->assertRedirect(route('website.quote'));
        $enquiry = WebsiteEnquiry::query()->firstOrFail();

        $this->actingAs($staff)
            ->post('/enquiries/'.$enquiry->id.'/spam')
            ->assertRedirect(route('enquiries.index'));

        $enquiry->refresh();
        $this->assertTrue($enquiry->is_spam);
        $this->assertNull($enquiry->hidden_at);
        $this->assertSame(1, WebsiteEnquiry::query()->count());

        $this->actingAs($staff)
            ->get('/enquiries')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('enquiries')->has('enquiries', 0));
    }

    public function test_staff_can_remove_enquiry_from_the_review_list_without_deleting_the_row(): void
    {
        User::factory()->admin()->create();
        $staff = User::factory()->create();

        $this->post('/website/quote', $this->validQuote())->assertRedirect(route('website.quote'));
        $enquiry = WebsiteEnquiry::query()->firstOrFail();

        $this->actingAs($staff)
            ->post('/enquiries/'.$enquiry->id.'/delete')
            ->assertRedirect(route('enquiries.index'));

        $enquiry->refresh();
        $this->assertNotNull($enquiry->hidden_at);
        $this->assertSame(1, WebsiteEnquiry::query()->count());

        $this->actingAs($staff)
            ->get('/enquiries')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('enquiries')->has('enquiries', 0));
    }

    public function test_guests_cannot_mark_or_remove_enquiries(): void
    {
        User::factory()->admin()->create();
        $this->post('/website/quote', $this->validQuote())->assertRedirect(route('website.quote'));
        $enquiry = WebsiteEnquiry::query()->firstOrFail();

        $this->post('/enquiries/'.$enquiry->id.'/spam')->assertRedirect(route('login'));
        $this->post('/enquiries/'.$enquiry->id.'/delete')->assertRedirect(route('login'));

        $enquiry->refresh();
        $this->assertFalse($enquiry->is_spam);
        $this->assertNull($enquiry->hidden_at);
    }

    public function test_staff_can_view_enquiries_and_content_is_escaped(): void
    {
        User::factory()->admin()->create();
        $staff = User::factory()->create();

        $this->post('/website/quote', $this->validQuote([
            'customer_name' => '<script>alert("xss")</script>',
            'product_requirement' => '<img src=x onerror=alert(1)>',
            'message' => '<b>bold</b>',
        ]))->assertRedirect(route('website.quote'));

        $response = $this->actingAs($staff)
            ->get('/enquiries')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('enquiries')
                ->has('enquiries', 1)
                ->where('enquiries.0.customerName', '<script>alert("xss")</script>'));

        $response
            ->assertDontSee('<script>alert("xss")</script>', false)
            ->assertDontSee('<img src=x onerror=alert(1)>', false);
    }

    public function test_invalid_quote_redisplays_escaped_input(): void
    {
        $this->from('/website/quote')
            ->followingRedirects()
            ->post('/website/quote', [
                'customer_name' => '<script>alert("xss")</script>',
                'phone' => '',
                'product_type' => 'shopping_bags',
            ])
            ->assertOk()
            ->assertSee('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', false)
            ->assertDontSee('<script>alert("xss")</script>', false);
    }

    public function test_existing_admin_and_factory_routes_still_load(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->get('/')->assertOk();
        $this->actingAs($admin)->get('/settings')->assertOk();
        $this->actingAs($admin)->get('/bags/production')->assertOk();
        $this->actingAs($admin)->get('/people/expenses')->assertOk();
        $this->actingAs($admin)->get('/sales/payments')->assertOk();
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function validQuote(array $overrides = []): array
    {
        return array_merge([
            'customer_name' => 'Ahmed Khan',
            'company_name' => 'Khan Traders',
            'phone' => '03001234567',
            'product_type' => 'shopping_bags',
            'product_requirement' => 'Printed shopping bags, 12x16',
            'quantity' => '10,000 pieces',
            'message' => 'Need a sample if available.',
        ], $overrides);
    }
}
