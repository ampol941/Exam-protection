<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

/**
 * งานที่มอบหมาย นักเรียนส่งเป็นข้อความและ/หรือไฟล์
 */
class Assignment extends Model
{
    public const MAX_SUBMISSION_FILES = 5;

    protected $fillable = ['course_id', 'title', 'instructions', 'max_score', 'due_at', 'allow_late'];

    protected function casts(): array
    {
        return ['max_score' => 'float', 'due_at' => 'datetime', 'allow_late' => 'boolean'];
    }

    protected static function booted(): void
    {
        // ไฟล์โจทย์และไฟล์ที่นักเรียนส่งอยู่บนดิสก์ ต้องลบเอง (แถวในฐานข้อมูลลบตาม foreign key)
        static::deleting(fn (Assignment $assignment) => $assignment->purgeFiles());
    }

    public function purgeFiles(): void
    {
        $this->attachments()->get()->each->delete();
        $this->submissions()->with('attachments')->get()
            ->each(fn (AssignmentSubmission $s) => $s->attachments->each->delete());
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function item(): MorphOne
    {
        return $this->morphOne(CourseItem::class, 'itemable');
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(AssignmentSubmission::class);
    }

    public function gradebookMaxScore(): float
    {
        return (float) $this->max_score;
    }

    public function isPastDue(): bool
    {
        return $this->due_at !== null && now()->greaterThan($this->due_at);
    }

    /**
     * นักเรียนส่งหรือแก้งานได้ไหม (ไม่รวมการตรวจสิทธิ์เข้ารายวิชา)
     */
    public function acceptsSubmissionFrom(?AssignmentSubmission $submission): bool
    {
        if ($submission?->score !== null) {
            return false; // ตรวจแล้ว ล็อก จนกว่าครูจะคืนงาน
        }

        return $this->allow_late || ! $this->isPastDue();
    }
}
