<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Form extends Model
{
    use HasUuids;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'title',
        'description',
        'owner_id',
        'shuffle_questions',
        'shuffle_choices',
        'time_limit_minutes',
        'show_score_immediately',
        'allow_answer_review',
        'allow_exam_review',
        'pass_score',
        'max_retakes',
    ];

    protected static function booted(): void
    {
        // ข้อสอบถูกลบตามแบบทดสอบที่ระดับฐานข้อมูล แต่รายการในรายวิชาชี้ด้วย morph จึงต้องลบเอง
        static::deleting(function (Form $form) {
            CourseItem::where('itemable_type', CourseItem::EXAM)
                ->whereIn('itemable_id', $form->exams()->pluck('id'))
                ->delete();
        });
    }

    protected $attributes = [
        'shuffle_questions' => true,
        'shuffle_choices' => true,
        'time_limit_minutes' => 60,
        'show_score_immediately' => true,
        'allow_answer_review' => false,
        'allow_exam_review' => true,
        'max_retakes' => 1,
    ];

    protected function casts(): array
    {
        return [
            'shuffle_questions' => 'boolean',
            'shuffle_choices' => 'boolean',
            'time_limit_minutes' => 'integer',
            'show_score_immediately' => 'boolean',
            'allow_answer_review' => 'boolean',
            'allow_exam_review' => 'boolean',
            'pass_score' => 'float',
            'max_retakes' => 'integer',
        ];
    }

    public function questions(): HasMany {
        return $this->hasMany(Question::class);
    }

    public function owner(): BelongsTo {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * ชั้นเรียนที่ครูมอบแบบทดสอบนี้ให้ นักเรียนในชั้นเหล่านี้เท่านั้นที่เข้าสอบได้
     */
    public function classrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class);
    }

    public function exams(): HasMany {
        return $this->hasMany(ExamSession::class);
    }

    /**
     * รอบสอบหลักของแบบทดสอบ สร้างให้อัตโนมัติถ้ายังไม่มี (แบบทดสอบหนึ่งชุดใช้รอบสอบเดียว)
     */
    public function defaultExamSession(): ExamSession
    {
        return $this->exams()->orderBy('created_at', 'desc')->first()
            ?? $this->exams()->create([
                'teacher_id' => $this->owner_id,
                'title' => $this->title,
                'start_date' => now()->subYear(),
                'end_date' => now()->addYears(10),
            ]);
    }
}
