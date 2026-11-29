<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ExamSession extends Model
{
    use HasUuids;
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'form_id',
        'teacher_id',
        'title',
        'start_date',
        'end_date',
        'results_released_at',
        'retake_opened_at',
    ];

    protected $attributes = [
    ];

    protected function casts(): array
    {
        return [
            'results_released_at' => 'datetime',
            'retake_opened_at' => 'datetime',
        ];
    }

    public function isOwnedBy($user): bool
    {
        return $user && $this->form && (int) $this->form->owner_id === (int) $user->id;
    }

    /**
     * ใครเข้าสอบข้อสอบนี้ได้ (ตามกติกาเดียวกับ StudentAccess) ใช้เตือนครูในหน้ารายการแบบทดสอบและหน้าคุมสอบ
     * reachable = false แปลว่าไม่มีนักเรียนคนไหนเข้าสอบได้ นักเรียนที่เปิดลิงก์จะถูกส่งกลับหน้าหลัก
     *
     * @return array{classrooms: list<string>, course: ?array{id: int, title: string, label: string, ok: bool, problem: ?string}, reachable: bool}
     */
    public function audience(): array
    {
        $classrooms = $this->form?->classrooms()->get()->pluck('label')->values()->all() ?? [];

        $item = CourseItem::where('itemable_type', CourseItem::EXAM)->where('itemable_id', $this->id)
            ->with(['course' => fn ($q) => $q->withCount('classrooms')->with('subject')])
            ->first();
        $course = null;
        if ($item?->course) {
            $problem = match (true) {
                ! $item->is_published => 'ข้อสอบถูกซ่อนไว้ในรายวิชา',
                $item->course->status === 'draft' => 'รายวิชายังเป็นฉบับร่าง',
                $item->course->classrooms_count === 0 => 'รายวิชายังไม่ได้เลือกชั้นเรียน',
                default => null,
            };
            $course = [
                'id' => $item->course->id,
                'title' => $item->course->title,
                'label' => trim(($item->course->subject?->code ?? '').' '.$item->course->title),
                'ok' => $problem === null,
                'problem' => $problem,
            ];
        }

        return [
            'classrooms' => $classrooms,
            'course' => $course,
            'reachable' => $classrooms !== [] || ($course['ok'] ?? false),
        ];
    }

    /**
     * ครูเผยแพร่ผลสอบ/เฉลยแล้ว (ปิดรับผู้เข้าสอบใหม่)
     */
    public function resultsReleased(): bool
    {
        return $this->results_released_at !== null;
    }

    /**
     * คะแนนเต็มของข้อสอบ = ผลรวมคะแนนของทุกข้อในแบบทดสอบ
     */
    public function maxScore(): float
    {
        return (float) ($this->form?->questions()->sum('point') ?? 0);
    }

    /**
     * ครูเปิดให้คนที่ไม่ผ่านสอบแก้อยู่
     */
    public function retakeOpen(): bool
    {
        return $this->retake_opened_at !== null;
    }

    public function participants(): HasMany
    {
        return $this->hasMany(ExamParticipant::class);
    }

    public function form(): BelongsTo {
        return $this->belongsTo(Form::class);
    }

    public function teacher(): BelongsTo {
        return $this->belongsTo(User::class, 'teacher_id');
    }
}
