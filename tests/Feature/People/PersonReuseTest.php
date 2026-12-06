<?php

namespace Tests\Feature\People;

use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersonReuseTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        User::factory()->admin()->create();
        SetupState::forgetCachedState();
    }

    public function test_adding_operator_with_existing_supplier_name_reuses_the_person(): void
    {
        $user = User::factory()->create();
        $supplier = Person::query()->create(['name' => 'Shared Ali', 'phone' => '03001111111']);
        $supplier->roles()->create(['role' => 'raw_supplier']);

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.operator.store'), [
                'name' => 'shared ali',
                'phone' => '03001111111',
            ])
            ->assertRedirect()
            ->assertSessionHas('createdOperatorId', $supplier->id);

        $this->assertSame(1, Person::query()->whereRaw('LOWER(name) = ?', ['shared ali'])->count());
        $this->assertTrue($supplier->fresh('roles')->hasRole('raw_supplier'));
        $this->assertTrue($supplier->fresh('roles')->hasRole('worker'));
    }

    public function test_receipt_person_quick_add_reuses_matching_name(): void
    {
        $user = User::factory()->create();
        $existing = Person::query()->create(['name' => 'Khan', 'phone' => '']);
        $existing->roles()->create(['role' => 'customer']);

        $this->actingAs($user)
            ->from(route('receipts.create'))
            ->post(route('receipts.person.store'), ['name' => 'Khan', 'phone' => '0300222'])
            ->assertRedirect()
            ->assertSessionHas('createdPersonId', $existing->id);

        $this->assertSame(1, Person::query()->where('name', 'Khan')->count());
        $person = $existing->fresh('roles');
        $this->assertTrue($person->hasRole('customer'));
        $this->assertTrue($person->hasRole('raw_supplier'));
        $this->assertSame('0300222', $person->phone);
    }
}
