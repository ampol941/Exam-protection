<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class CreateUser extends Command
{
    protected $signature = 'make:user';
    protected $description = 'Interactively create a new user';

    public function handle()
    {
        $this->info("=== Create New User ===");

        $name = $this->ask('Name');

        do {
            $email = $this->ask('Email');

            if (User::where('email', $email)->exists()) {
                $this->error('This email already exists. Please enter another.');
            } else {
                break;
            }
        } while (true);

        $password = $this->secret('Password');

        $role = $this->choice('Role', ['admin', 'teacher', 'student', 'user'], 3);

        $user = User::create([
            'name'     => $name,
            'email'    => $email,
            'password' => Hash::make($password),
            'role'     => $role,
        ]);

        $this->info("\nUser created successfully!");

        $this->table(
            ['ID', 'Name', 'Email', 'Role'],
            [[$user->id, $user->name, $user->email, $user->role]]
        );

        return Command::SUCCESS;
    }
}
