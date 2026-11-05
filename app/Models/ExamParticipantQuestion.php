<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExamParticipantQuestion extends Model
{
    use HasUuids;
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'question_id',
        'order',
        'question_choice_id',
        'question_answer',
        'awarded_points',
        'feedback',
        'graded_by',
        'graded_at',
        'answered_at',
    ];

    protected function casts(): array
    {
        return [
            'awarded_points' => 'float',
            'graded_at' => 'datetime',
            'answered_at' => 'datetime',
        ];
    }

    public function participant(): BelongsTo {
        return $this->belongsTo(ExamParticipant::class, 'participant_id');
    }

    public function question(): BelongsTo {
        return $this->belongsTo(Question::class);
    }

}
