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
        'extra_minutes',
        'results_released_at',
    ];

    protected $attributes = [
        'extra_minutes' => 0,
    ];

    protected function casts(): array
    {
        return [
            'extra_minutes' => 'integer',
            'results_released_at' => 'datetime',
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
