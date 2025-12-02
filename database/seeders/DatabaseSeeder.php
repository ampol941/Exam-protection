<?php

namespace Database\Seeders;

use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        User::create([
            'id' => 1,
            'name' => 'วชิรวิทย์ อาสนะคงอยู่',
            'role' => 'admin',
            'password' => bcrypt('HackerTH51'),
            'email' => 'test01@example.com',
        ]);
        User::create([
            'id' => 2,
            'name' => 'เตชินท์ อาสนะคงอยู่',
            'role' => 'admin',
            'password' => bcrypt('HackerTH51'),
            'email' => 'test02@example.com',
        ]);
    }
}
