<?php

namespace App\Models;

use App\Services\CourseNotifier;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * ข้อสอบหนึ่งชุดในรายวิชา ชี้ไปที่ exam_sessions ผ่าน morph map ('exam')
 * ข้อสอบหนึ่งชุดอยู่ได้รายวิชาเดียว (unique itemable_type, itemable_id)
 */
class CourseItem extends Model
{
    public const EXAM = 'exam';

    protected $fillable = ['course_id', 'itemable_type', 'itemable_id', 'order', 'is_published'];

    // ค่าเริ่มต้นเดียวกับคอลัมน์ ต้องใส่ไว้ที่ model ด้วย ไม่อย่างนั้น event saved ตอนสร้างจะเห็น is_published เป็น null แล้วไม่แจ้งเตือน
    protected $attributes = ['itemable_type' => self::EXAM, 'is_published' => true];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }

    protected static function booted(): void
    {
        // แจ้งนักเรียนเมื่อข้อสอบเพิ่งเปิดให้เห็น (เพิ่มแบบเปิด หรือเปลี่ยนจากซ่อนเป็นแสดง)
        static::saved(function (CourseItem $item) {
            if ($item->is_published && ($item->wasRecentlyCreated || $item->wasChanged('is_published'))) {
                app(CourseNotifier::class)->examPublished($item);
            }
        });
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function itemable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * ข้อสอบของรายการนี้ (ชื่อเดียวกับ itemable แต่อ่านง่ายกว่า)
     */
    public function exam(): BelongsTo
    {
        return $this->belongsTo(ExamSession::class, 'itemable_id');
    }

    /**
     * รายวิชาของข้อสอบชุดนี้ ถ้ามี
     */
    public static function courseIdForExam(string $examId): ?int
    {
        $id = self::where('itemable_type', self::EXAM)->where('itemable_id', $examId)->value('course_id');

        return $id === null ? null : (int) $id;
    }
}
