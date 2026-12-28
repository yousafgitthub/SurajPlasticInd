<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function createAdmin(array $overrides = []): User
    {
        $user = User::factory()->admin()->create($overrides);
        SetupState::forgetCachedState();

        return $user;
    }

    public function test_unregistered_email_gets_the_same_generic_reset_response(): void
    {
        Notification::fake();
        $this->createAdmin(['email' => 'admin@example.com']);

        $this->from('/forgot-password')
            ->post('/forgot-password', ['email' => 'missing@example.com'])
            ->assertRedirect('/forgot-password')
            ->assertSessionHas('status', 'If that email address is in our system, we will send a password reset link shortly.');

        Notification::assertNothingSent();
    }

    public function test_repeated_reset_requests_keep_the_generic_response(): void
    {
        Notification::fake();
        $this->createAdmin(['email' => 'admin@example.com']);

        $this->from('/forgot-password')
            ->post('/forgot-password', ['email' => 'admin@example.com'])
            ->assertSessionHas('status', 'If that email address is in our system, we will send a password reset link shortly.');

        $this->from('/forgot-password')
            ->post('/forgot-password', ['email' => 'admin@example.com'])
            ->assertSessionHas('status', 'If that email address is in our system, we will send a password reset link shortly.');
    }

    public function test_invalid_email_is_rejected_on_forgot_password(): void
    {
        $this->createAdmin();

        $this->from('/forgot-password')
            ->post('/forgot-password', ['email' => 'not-an-email'])
            ->assertRedirect('/forgot-password')
            ->assertSessionHasErrors('email');
    }

    public function test_reset_email_is_branded_and_contains_the_reset_link(): void
    {
        Notification::fake();
        $user = $this->createAdmin(['email' => 'admin@example.com']);

        $this->post('/forgot-password', [
            'email' => 'admin@example.com',
            'locale' => 'ur',
        ])->assertSessionHas('status');

        Notification::assertSentTo($user, ResetPasswordNotification::class);
        Notification::assertSentTo($user, function (ResetPasswordNotification $notification) use ($user) {
            $mail = $notification->toMail($user);
            $html = view($mail->view, $mail->viewData)->render();

            return $notification->mailLocale === 'ur'
                && str_contains($html, (string) config('app.name'))
                && str_contains($html, 'پاس ورڈ دوبارہ مقرر کریں')
                && str_contains($html, '/reset-password/')
                && str_contains($html, '60');
        });
    }

    public function test_password_reset_allows_login_with_the_new_password_only(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);
        $token = Password::createToken($user);

        $this->post('/reset-password', [
            'token' => $token,
            'email' => 'admin@example.com',
            'password' => 'NewStr0ngPass!',
            'password_confirmation' => 'NewStr0ngPass!',
        ])->assertRedirect(route('login'))
            ->assertSessionHas('status', 'Your password has been reset. Please sign in.');

        $this->assertTrue(Hash::check('NewStr0ngPass!', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'admin@example.com']);

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);
        $this->assertGuest();

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'NewStr0ngPass!',
        ])->assertRedirect('/');
        $this->assertAuthenticatedAs($user);
    }

    public function test_invalid_reset_token_is_rejected(): void
    {
        $this->createAdmin(['email' => 'admin@example.com']);

        $this->from('/reset-password/invalid-token')
            ->post('/reset-password', [
                'token' => 'invalid-token',
                'email' => 'admin@example.com',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'NewStr0ngPass!',
            ])
            ->assertSessionHasErrors('email');
    }

    public function test_expired_reset_token_is_rejected(): void
    {
        $user = $this->createAdmin(['email' => 'admin@example.com']);
        $token = Password::createToken($user);

        DB::table('password_reset_tokens')
            ->where('email', 'admin@example.com')
            ->update(['created_at' => now()->subMinutes(61)]);

        $this->from('/reset-password/'.$token)
            ->post('/reset-password', [
                'token' => $token,
                'email' => 'admin@example.com',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'NewStr0ngPass!',
            ])
            ->assertSessionHasErrors('email');

        $this->assertTrue(Hash::check('password', $user->fresh()->password));
    }

    public function test_reset_token_cannot_be_reused(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);
        $token = Password::createToken($user);

        $this->post('/reset-password', [
            'token' => $token,
            'email' => 'admin@example.com',
            'password' => 'NewStr0ngPass!',
            'password_confirmation' => 'NewStr0ngPass!',
        ])->assertRedirect(route('login'));

        $this->from('/reset-password/'.$token)
            ->post('/reset-password', [
                'token' => $token,
                'email' => 'admin@example.com',
                'password' => 'AnotherStr0ngPass!',
                'password_confirmation' => 'AnotherStr0ngPass!',
            ])
            ->assertSessionHasErrors('email');

        $this->assertTrue(Hash::check('NewStr0ngPass!', $user->fresh()->password));
    }

    public function test_reset_rejects_mismatched_and_weak_passwords(): void
    {
        $user = $this->createAdmin(['email' => 'admin@example.com']);
        $token = Password::createToken($user);

        $this->from('/reset-password/'.$token)
            ->post('/reset-password', [
                'token' => $token,
                'email' => 'admin@example.com',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'DifferentPass!',
            ])
            ->assertSessionHasErrors('password');

        $this->from('/reset-password/'.$token)
            ->post('/reset-password', [
                'token' => $token,
                'email' => 'admin@example.com',
                'password' => 'short',
                'password_confirmation' => 'short',
            ])
            ->assertSessionHasErrors('password');
    }

    public function test_guest_cannot_open_or_submit_change_password(): void
    {
        $this->createAdmin();

        $this->get('/account/password')->assertRedirect(route('login'));
        $this->put('/account/password', [
            'current_password' => 'password',
            'password' => 'NewStr0ngPass!',
            'password_confirmation' => 'NewStr0ngPass!',
        ])->assertRedirect(route('login'));
    }

    public function test_change_password_requires_the_current_password(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);

        $this->actingAs($user)
            ->from('/settings')
            ->put('/account/password', [
                'current_password' => 'wrong-password',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'NewStr0ngPass!',
            ])
            ->assertRedirect('/settings')
            ->assertSessionHasErrors('current_password');

        $this->assertTrue(Hash::check('OldStr0ngPass!', $user->fresh()->password));
    }

    public function test_authenticated_user_can_change_own_password_and_stay_signed_in(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);
        $other = User::factory()->create([
            'role' => UserRole::Staff,
            'password' => 'StaffStr0ngPass!',
        ]);

        $this->actingAs($user)
            ->from('/settings')
            ->put('/account/password', [
                'current_password' => 'OldStr0ngPass!',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'NewStr0ngPass!',
            ])
            ->assertRedirect('/settings#change-password')
            ->assertSessionHas('status', 'Your password has been changed.');

        $this->assertAuthenticatedAs($user);
        $this->assertTrue(Hash::check('NewStr0ngPass!', $user->fresh()->password));
        $this->assertTrue(Hash::check('StaffStr0ngPass!', $other->fresh()->password));

        $this->post('/logout');

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);
        $this->assertGuest();

        $this->post('/login', [
            'email' => 'admin@example.com',
            'password' => 'NewStr0ngPass!',
        ])->assertRedirect('/');
        $this->assertAuthenticatedAs($user->fresh());
    }

    public function test_change_password_rejects_mismatch_and_weak_password(): void
    {
        $user = $this->createAdmin([
            'email' => 'admin@example.com',
            'password' => 'OldStr0ngPass!',
        ]);

        $this->actingAs($user)
            ->from('/settings')
            ->put('/account/password', [
                'current_password' => 'OldStr0ngPass!',
                'password' => 'NewStr0ngPass!',
                'password_confirmation' => 'DifferentPass!',
            ])
            ->assertSessionHasErrors('password');

        $this->actingAs($user)
            ->from('/settings')
            ->put('/account/password', [
                'current_password' => 'OldStr0ngPass!',
                'password' => 'short',
                'password_confirmation' => 'short',
            ])
            ->assertSessionHasErrors('password');

        $this->assertTrue(Hash::check('OldStr0ngPass!', $user->fresh()->password));
    }

    public function test_authenticated_user_is_redirected_away_from_forgot_password(): void
    {
        $user = $this->createAdmin();

        $this->actingAs($user)
            ->get('/forgot-password')
            ->assertRedirect('/');
    }
}
