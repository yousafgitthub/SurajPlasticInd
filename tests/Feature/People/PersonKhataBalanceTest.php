<?php

namespace Tests\Feature\People;

use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PersonKhataBalanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_khata_list_balances_use_one_aggregate_query(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();

        foreach (['A', 'B', 'C'] as $name) {
            $person = Person::query()->create(['name' => $name, 'phone' => '']);
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => '2026-12-02',
                'entry_type' => 'receivable',
                'amount' => 100,
                'reference_type' => 'test',
                'reference_id' => $name,
                'note' => 'opening',
            ]);
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => '2026-12-02',
                'entry_type' => 'receipt',
                'amount' => 40,
                'reference_type' => 'test',
                'reference_id' => $name.'-pay',
                'note' => 'receipt',
            ]);
        }

        DB::flushQueryLog();
        DB::enableQueryLog();

        $response = $this->actingAs($admin)->get('/people/khata');
        $response->assertOk();

        $khataSelects = collect(DB::getQueryLog())
            ->filter(fn (array $query) => str_contains($query['query'], 'mis_khata_entries')
                && ! str_contains(strtolower($query['query']), 'insert'))
            ->count();

        // One aggregate join, plus the paginator COUNT query that repeats it. Not one query per person.
        $this->assertLessThanOrEqual(2, $khataSelects);

        $response->assertInertia(fn ($page) => $page
            ->component('people/khata')
            ->has('people.data', 3)
            ->where('people.data.0.balance', fn ($balance) => (float) $balance === 60.0)
            ->where('people.data.1.balance', fn ($balance) => (float) $balance === 60.0)
            ->where('people.data.2.balance', fn ($balance) => (float) $balance === 60.0));
    }

    public function test_staff_cannot_open_admin_users(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $staff = User::factory()->create();

        $this->actingAs($staff)->get('/admin/users')->assertForbidden();
        $this->actingAs($admin)->get('/admin/users')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }
}
