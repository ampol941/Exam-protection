<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * หนึ่งรายการในหน่วยการเรียน ชี้ไปที่บทเรียน (lesson) หรือข้อสอบ (exam)
 */
class CourseItem extends Model
{
    public const LESSON = 'lesson';
    public const EXAM = 'exam';
    public const ASSIGNMENT = 'assignment';

    /** รายการที่มีคะแนน จึงมีคอลัมน์ในสมุดคะแนน */
    public const GRADED = [self::EXAM, self::ASSIGNMENT];

    protected $fillable = ['course_id', 'course_section_id', 'itemable_type', 'itemable_id', 'order', 'is_published'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }

    protected static function booted(): void
    {
        // งานและข้อสอบได้คอลัมน์ในสมุดคะแนนอัตโนมัติ น้ำหนักเริ่มต้นเท่าคะแนนเต็ม
        static::created(function (CourseItem $item) {
            if (in_array($item->itemable_type, self::GRADED, true)) {
                GradeItem::firstOrCreate(
                    ['course_id' => $item->course_id, 'source_type' => $item->itemable_type, 'source_id' => $item->itemable_id],
                    [
                        'points' => (float) ($item->itemable?->gradebookMaxScore() ?? 0),
                        'order' => (int) GradeItem::where('course_id', $item->course_id)->max('order') + 1,
                    ],
                );
            }
        });

        // บทเรียนและงานเป็นของรายการนี้รายการเดียวจึงลบตาม ส่วนข้อสอบเป็นของแบบทดสอบ จึงไม่ลบ
        static::deleting(function (CourseItem $item) {
            if (in_array($item->itemable_type, [self::LESSON, self::ASSIGNMENT], true)) {
                $item->itemable?->delete();
            }
        });

        // แจ้งนักเรียนเมื่อรายการเพิ่งเปิดให้เห็น (สร้างแบบเปิด หรือเปลี่ยนจากซ่อนเป็นแสดง)
        static::saved(function (CourseItem $item) {
            if ($item->is_published && ($item->wasRecentlyCreated || $item->wasChanged('is_published'))) {
                app(\App\Services\CourseNotifier::class)->itemPublished($item);
            }
        });

        static::deleted(function (CourseItem $item) {
            GradeItem::where('course_id', $item->course_id)
                ->where('source_type', $item->itemable_type)
                ->where('source_id', $item->itemable_id)
                ->delete();
        });
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(CourseSection::class, 'course_section_id');
    }

    public function itemable(): MorphTo
    {
        return $this->morphTo();
    }

    public function isLesson(): bool
    {
        return $this->itemable_type === self::LESSON;
    }
}
