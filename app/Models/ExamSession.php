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
     * ครูเผยแพร่ผลสอบ/เฉลยแล้ว (ปิดรับผู้เข้าสอบใหม่)
     */
    public function resultsReleased(): bool
    {
        return $this->results_released_at !== null;
    }

    /**
     * คะแนนเต็มของข้อสอบ = ผลรวมคะแนนของทุกข้อในแบบทดสอบ
     */
    public function gradebookMaxScore(): float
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
