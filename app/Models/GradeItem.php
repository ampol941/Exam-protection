<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * หนึ่งคอลัมน์ในสมุดคะแนน
 * source_type: assignment / exam (สร้างอัตโนมัติเมื่อเพิ่มเข้ารายวิชา) หรือ manual (ครูกรอกเอง)
 * points = น้ำหนักในคะแนนรวม คะแนนที่ได้คิดเป็น score / คะแนนเต็ม × points
 */
class GradeItem extends Model
{
    public const CATEGORIES = [
        'collect' => 'คะแนนเก็บ',
        'midterm' => 'สอบกลางภาค',
        'final' => 'สอบปลายภาค',
        'affective' => 'จิตพิสัย',
    ];

    protected $fillable = ['course_id', 'source_type', 'source_id', 'title', 'category', 'max_score', 'points', 'order'];

    protected function casts(): array
    {
        return ['max_score' => 'float', 'points' => 'float'];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class);
    }

    public function isManual(): bool
    {
        return $this->source_type === 'manual';
    }
}
