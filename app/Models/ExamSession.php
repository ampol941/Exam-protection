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
    ];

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
