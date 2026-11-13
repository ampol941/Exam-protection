<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * บัญชีนักเรียน (guard: student_account) ใช้ล็อกอินด้วยเลขประจำตัวและรหัสผ่าน
 * ต่างจาก ExamParticipant (guard: student) ซึ่งเป็นการเข้าสอบหนึ่งครั้งในหนึ่งรอบสอบ
 */
class Student extends Authenticatable
{
    use Notifiable;

    protected $fillable = [
        'student_number',
        'first_name',
        'last_name',
        'classroom_id',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    protected static function booted(): void
    {
        // สมัครใหม่หรือย้ายชั้น: ลงทะเบียนรายวิชาที่ชั้นใหม่เรียนอยู่ (รายวิชาเดิมยังอยู่เป็นประวัติ)
        static::saved(function (Student $student) {
            if ($student->wasChanged('classroom_id') || $student->wasRecentlyCreated) {
                app(\App\Services\CourseEnrollmentService::class)->enrollIntoClassroomCourses($student);
            }
        });
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class);
    }

    public function participants(): HasMany
    {
        return $this->hasMany(ExamParticipant::class);
    }

    public function getFullNameAttribute(): string
    {
        return trim($this->first_name.' '.$this->last_name);
    }
}
