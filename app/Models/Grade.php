<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * คะแนนที่ครูกรอกเองในช่อง manual ของสมุดคะแนน
 */
class Grade extends Model
{
    protected $fillable = ['grade_item_id', 'student_id', 'score', 'graded_by'];

    protected function casts(): array
    {
        return ['score' => 'float'];
    }
}
