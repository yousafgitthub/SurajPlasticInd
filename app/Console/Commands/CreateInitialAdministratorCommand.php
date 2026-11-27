<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateInitialAdministratorCommand extends Command
{
    protected $signature = 'suraj:create-admin
        {--name= : Administrator full name}
        {--email= : Administrator email}
        {--password= : Password (omit to be prompted securely)}';

    protected $description = 'Create the first administrator account when none exists';

    public function handle(): int
    {
        if (SetupState::hasAdministrator()) {
            $this->error('An administrator account already exists. This command only runs when no administrator is present.');

            return self::FAILURE;
        }

        $name = $this->option('name') ?? $this->ask('Administrator name');
        $email = $this->option('email') ?? $this->ask('Administrator email');
        $password = $this->option('password') ?? $this->secret('Password (min 8 characters)');
        $passwordConfirm = $this->option('password') ? null : $this->secret('Confirm password');

        $data = [
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'password_confirmation' => $passwordConfirm ?? $password,
        ];

        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        if (User::query()->where('role', UserRole::Admin)->exists()) {
            $this->error('An administrator was created while this command was running.');

            return self::FAILURE;
        }

        User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => UserRole::Admin,
            'is_active' => true,
        ]);

        SetupState::forgetCachedState();

        $this->info('Initial administrator created successfully.');

        return self::SUCCESS;
    }
}