<?php

namespace App\Support;

use App\Models\Student;
use App\Models\User;

/**
 * ผู้ใช้ที่ล็อกอินอยู่ ไม่ว่าจะเป็นครู (guard web) หรือนักเรียน (guard student_account)
 * ใช้กับส่วนที่ทั้งสองฝ่ายใช้ร่วมกัน เช่น กระดานถามตอบ และการแจ้งเตือน
 */
class CurrentActor
{
    public static function get(): User|Student|null
    {
        return auth('web')->user() ?? auth('student_account')->user();
    }
}
