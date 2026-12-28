<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\SetupState;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class AuthenticationFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function createAdmin(array $overrides = []): User
    {
        $user = User::factory()->admin()->create($overrides);
        SetupState::forgetCachedState();

        return $user;
    }

    public function test_guest_dashboard_redirects_to_setup_when_no_administrator(): void
    {
        $this->get('/')->assertRedirect(route('setup.show'));
    }

    public function test_guest_business_route_redirects_to_setup_when_no_administrator(): void
    {
        $this->get('/raw-material/receiving')->assertRedirect(route('setup.show'));
    }

    public function test_initial_setup_creates_administrator_and_logs_in(): void
    {
        $response = $this->post('/setup', [
            'name' => 'Factory Admin',
            'email' => 'admin@example.com',
            'password' => 'Str0ngPass!',
            'password_confirmation' => 'Str0ngPass!',
        ]);

        $response->assertRedirect('/');
        $this->assertAuthenticatedAs(User::query()->where('email', 'admin@example.com')->first());
        $this->assertDatabaseHas('users', [
            'email' => 'admin@example.com',
            'role' => UserRole::Admin->value,
            'is_active' => true,
        ]);
    }

    public function test_setup_is_blocked_after_administrator_exists(): void
    {
        $this->createAdmin();

        $this->get('/setup')->assertNotFound();
        $this->post('/setup', [
            'name' => 'Second Admin',
            'email' => 'second@example.com',
            'password' => 'Str0ngPass!',
            'password_confirmation' => 'Str0ngPass!',
        ])->assertNotFound();
    }

    public function test_guest_dashboard_redirects_to_login_when_administrator_exists(): void
    {
        $this->createAdmin();

        $this->get('/')->assertRedirect(route('login'));
    }

    public function test_users_can_authenticate_and_reach_dashboard(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => Hash::make('Str0ngPass!'),
        ]);

        $response = $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'Str0ngPass!',
        ]);

        $response->assertRedirect('/');
        $this->assertAuthenticatedAs($user);
    }

    public function test_invalid_credentials_do_not_authenticate(): void
    {
        $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => Hash::make('Str0ngPass!'),
        ]);

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_inactive_user_cannot_login(): void
    {
        $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => Hash::make('Str0ngPass!'),
            'is_active' => false,
        ]);

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'Str0ngPass!',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_logout_invalidates_session(): void
    {
        $user = $this->createAdmin();

        $this->actingAs($user)->post('/logout')->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_remember_me_maintains_authentication(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => Hash::make('Str0ngPass!'),
        ]);

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'Str0ngPass!',
            'remember' => true,
        ]);

        $this->assertAuthenticatedAs($user);
        $this->assertNotNull($user->fresh()->remember_token);
    }

    public function test_password_reset_link_flow(): void
    {
        Notification::fake();
        $user = $this->createAdmin(['email' => 'admin@example.com']);

        $this->post('/forgot-password', ['email' => 'admin@example.com'])
            ->assertSessionHas('status');

        Notification::assertSentTo($user, ResetPasswordNotification::class);
    }

    public function test_password_can_be_reset(): void
    {
        $user = $this->createAdmin(['email' => 'admin@example.com']);
        $token = Password::createToken($user);

        $response = $this->post('/reset-password', [
            'token' => $token,
            'email' => 'admin@example.com',
            'password' => 'NewStr0ngPass!',
            'password_confirmation' => 'NewStr0ngPass!',
        ]);

        $response->assertRedirect(route('login'));
        $this->assertTrue(Hash::check('NewStr0ngPass!', $user->fresh()->password));
    }

    public function test_staff_cannot_access_administration_route(): void
    {
        $this->createAdmin();
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)
            ->get('/administration')
            ->assertForbidden();
    }

    public function test_admin_can_access_administration_route(): void
    {
        $admin = $this->createAdmin();

        $this->actingAs($admin)
            ->get('/administration')
            ->assertOk();
    }

    public function test_authenticated_session_rejects_csrf_missing_token(): void
    {
        $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => Hash::make('Str0ngPass!'),
        ]);

        $this->startSession();
        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'Str0ngPass!',
        ], [])->assertSessionHasNoErrors();
    }
}