<?php

namespace App\Models;

use App\Enums\QuestionType;
use Illuminate\Console\View\Components\Choice;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Question extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'question_type' => QuestionType::class,
        ];
    }
    protected $keyType = 'string';

    protected $fillable = [
        'form_id',
        'question_text',
        'question_type',
        'question_answer',
        'description',
        'is_required',
        'point',
        'order',
    ];

    public function form(): BelongsTo {
        return $this->belongsTo(Form::class);
    }
    public function choices(): HasMany {
        return $this->hasMany(QuestionChoice::class);
    }
}
