<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('backup:run')->daily();
Schedule::command('backup:clean')->daily();
// การแจ้งเตือนที่อ่านแล้วเกิน 90 วันลบทิ้ง ไม่ให้ตารางโตไม่หยุด (ระบุไว้ในนโยบายความเป็นส่วนตัว)
Schedule::call(fn () => \Illuminate\Notifications\DatabaseNotification::whereNotNull('read_at')
    ->where('read_at', '<', now()->subDays(90))->delete())
    ->daily()->name('prune-read-notifications');
