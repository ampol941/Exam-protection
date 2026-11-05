<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class SaveUser extends Command
{
    private const MIN_PASSWORD_LENGTH = 10;

    protected $signature = 'user:save
        {email : อีเมลของบัญชี}
        {--name= : ชื่อ (จำเป็นเมื่อสร้างบัญชีใหม่)}
        {--role= : teacher หรือ admin}';

    protected $description = 'สร้างบัญชีอาจารย์หรือผู้ดูแลระบบ หรือตั้งรหัสผ่านใหม่ให้บัญชีเดิม';

    public function handle(): int
    {
        $email = Str::lower(trim((string) $this->argument('email')));
        $role = $this->option('role');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('อีเมลไม่ถูกต้อง');

            return self::FAILURE;
        }

        if ($role !== null && !in_array($role, ['teacher', 'admin'], true)) {
            $this->error('role ต้องเป็น teacher หรือ admin');

            return self::FAILURE;
        }

        $user = User::where('email', $email)->first();
        $name = $this->option('name') ?? $user?->name;

        if (!$name) {
            $this->error('บัญชีใหม่ต้องระบุ --name');

            return self::FAILURE;
        }

        $password = (string) $this->secret('รหัสผ่าน (ปล่อยว่างเพื่อสุ่มให้)');
        $generated = $password === '';
        $password = $generated ? Str::password(16, symbols: false) : $password;

        if (strlen($password) < self::MIN_PASSWORD_LENGTH) {
            $this->error('รหัสผ่านต้องยาวอย่างน้อย '.self::MIN_PASSWORD_LENGTH.' ตัวอักษร');

            return self::FAILURE;
        }

        $isNew = $user === null;
        $user ??= new User(['email' => $email, 'role' => 'teacher']);
        $user->fill(array_filter(['name' => $name, 'role' => $role, 'password' => $password]));
        $user->save();

        $this->info(($isNew ? 'สร้างบัญชี' : 'อัปเดตบัญชี')." {$email} (role: {$user->role}) แล้ว");

        if ($generated) {
            $this->warn("รหัสผ่านที่สุ่มให้ (แสดงครั้งเดียว): {$password}");
        }

        return self::SUCCESS;
    }
}
