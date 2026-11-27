<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function admin(): User
    {
        $user = User::factory()->admin()->create();
        SetupState::forgetCachedState();

        return $user;
    }

    public function test_staff_cannot_access_user_management(): void
    {
        $this->admin();
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)->get('/admin/users')->assertForbidden();
    }

    public function test_admin_can_create_user(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post('/admin/users', [
                'name' => 'Line Operator',
                'email' => 'operator@example.com',
                'password' => 'Str0ngPass!',
                'password_confirmation' => 'Str0ngPass!',
                'role' => UserRole::Staff->value,
                'is_active' => true,
            ])
            ->assertRedirect(route('admin.users.index'));

        $this->assertDatabaseHas('users', [
            'email' => 'operator@example.com',
            'role' => UserRole::Staff->value,
        ]);
    }
}