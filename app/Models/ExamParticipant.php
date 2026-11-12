<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class ExamParticipant extends Authenticatable
{
    use HasUuids;
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'exam_session_id',
        'student_id',
        'attempt',
        'name',
        'number',
        'room',
        'started_at',
        'finished_at',
        'status',
        'score',
        'correct',
        'wrong',
    ];

    protected $attributes = [
        'attempt' => 1,
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'finished_at' => 'datetime',
            'attempt' => 'integer',
        ];
    }

    public function examSession(): BelongsTo
    {
        return $this->belongsTo(ExamSession::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function questions(): HasMany {
        return $this->hasMany(ExamParticipantQuestion::class, 'participant_id');
    }

    public function cheats(): HasMany {
        return $this->hasMany(ExamParticipantCheat::class, 'participant_id');
    }
}
