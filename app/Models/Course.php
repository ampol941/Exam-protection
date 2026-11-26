<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * รายวิชาที่เปิดสอนในภาคเรียนหนึ่ง ภายในมีรายการข้อสอบของวิชา (course_items)
 * draft = ครูเตรียมข้อสอบ นักเรียนยังไม่เห็น, published = เปิดสอบ, archived = จบภาคแล้ว ดูย้อนหลังได้อย่างเดียว
 */
class Course extends Model
{
    public const STATUSES = ['draft', 'published', 'archived'];

    protected $fillable = ['subject_id', 'academic_term_id', 'owner_id', 'title', 'description', 'status'];

    protected $attributes = ['status' => 'draft'];

    protected static function booted(): void
    {
        // เปลี่ยนครูผู้สอน: ข้อสอบในรายวิชาย้ายตามไปด้วย ไม่อย่างนั้นครูใหม่จะคุมสอบและตรวจข้อสอบเหล่านั้นไม่ได้
        static::updated(function (Course $course) {
            if (! $course->wasChanged('owner_id')) {
                return;
            }
            $examIds = $course->items()->where('itemable_type', CourseItem::EXAM)->pluck('itemable_id');
            if ($examIds->isEmpty()) {
                return;
            }
            $formIds = ExamSession::whereIn('id', $examIds)->pluck('form_id');
            Form::whereIn('id', $formIds)->update(['owner_id' => $course->owner_id]);
            ExamSession::whereIn('id', $examIds)->update(['teacher_id' => $course->owner_id]);
        });
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function term(): BelongsTo
    {
        return $this->belongsTo(AcademicTerm::class, 'academic_term_id');
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function classrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    /**
     * ข้อสอบในรายวิชา เรียงตามที่ครูจัด
     */
    public function items(): HasMany
    {
        return $this->hasMany(CourseItem::class)->orderBy('order')->orderBy('id');
    }

    /**
     * นักเรียนที่ลงทะเบียนอยู่ เรียงตามเลขประจำตัว
     */
    public function activeStudents()
    {
        return Student::query()
            ->whereIn('id', $this->enrollments()->where('status', 'active')->select('student_id'))
            ->with('classroom')
            ->get()
            ->sortBy('student_number', SORT_NATURAL)
            ->values();
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user && (int) $this->owner_id === (int) $user->id;
    }

    /**
     * นักเรียนเห็นรายวิชาที่เปิดเรียนหรือจบแล้ว ไม่เห็นฉบับร่าง
     */
    public function scopeVisibleToStudents(Builder $query): Builder
    {
        return $query->whereIn('status', ['published', 'archived']);
    }

    public function isVisibleToStudents(): bool
    {
        return in_array($this->status, ['published', 'archived'], true);
    }

    public function hasActiveStudent(Student $student): bool
    {
        return $this->enrollments()->where('student_id', $student->id)->where('status', 'active')->exists();
    }
}
