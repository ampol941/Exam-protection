<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class CreateUser extends Command
{
    // ไม่ต้องใส่ argument → ให้เป็น interactive
    protected $signature = 'make:user';
    protected $description = 'Interactively create a new user';

    public function handle()
    {
        $this->info("=== Create New User ===");

        // ถามชื่อ
        $name = $this->ask('Name');

        // ถาม email และ validate ซ้ำ
        do {
            $email = $this->ask('Email');

            if (User::where('email', $email)->exists()) {
                $this->error('This email already exists. Please enter another.');
            } else {
                break;
            }
        } while (true);

        // ถาม password (ซ่อน)
        $password = $this->secret('Password');

        // ถาม role (เลือกได้)
        $role = $this->choice('Role', ['admin', 'teacher', 'student', 'user'], 3);

        // สร้าง user
        $user = User::create([
            'name'     => $name,
            'email'    => $email,
            'password' => Hash::make($password),
            'role'     => $role,
        ]);

        $this->info("\nUser created successfully!");

        // แสดงเป็นตาราง
        $this->table(
            ['ID', 'Name', 'Email', 'Role'],
            [[$user->id, $user->name, $user->email, $user->role]]
        );

        return Command::SUCCESS;
    }
}
