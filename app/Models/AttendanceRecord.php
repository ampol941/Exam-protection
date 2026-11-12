<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttendanceRecord extends Model
{
    /** สถานะ → ป้ายภาษาไทย (มา/สาย นับว่าเข้าเรียน, ขาด/ลา ไม่นับ) */
    public const STATUSES = ['present' => 'มา', 'late' => 'สาย', 'absent' => 'ขาด', 'leave' => 'ลา'];

    public const ATTENDED = ['present', 'late'];

    protected $fillable = ['attendance_session_id', 'student_id', 'status'];
}
