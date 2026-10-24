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
        'question_answer'
    ];

    public function question(): BelongsTo {
        return $this->belongsTo(Question::class);
    }

}
