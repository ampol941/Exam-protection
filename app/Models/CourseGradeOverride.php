<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * ผลการเรียนที่ครูกำหนดแทนเกรดที่คำนวณได้
 */
class CourseGradeOverride extends Model
{
    public const GRADES = [
        'ขร.' => 'ขาดเรียน (ขร.)',
        'มส.' => 'ไม่มีสิทธิ์สอบ (มส.)',
        'มผ.' => 'ไม่ผ่าน (มผ.)',
        'ผ.' => 'ผ่าน (ผ.)',
        'ถ.' => 'ถอนรายวิชา (ถ.)',
    ];

    protected $fillable = ['course_id', 'student_id', 'grade'];
}
