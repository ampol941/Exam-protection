<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class AssignmentSubmission extends Model
{
    protected $fillable = ['assignment_id', 'student_id', 'content', 'submitted_at', 'score', 'feedback', 'graded_by', 'graded_at'];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'graded_at' => 'datetime', 'score' => 'float'];
    }

    protected static function booted(): void
    {
        static::deleting(fn (AssignmentSubmission $s) => $s->attachments()->get()->each->delete());
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable');
    }

    public function isSubmitted(): bool
    {
        return $this->submitted_at !== null;
    }

    public function isLate(): bool
    {
        $due = $this->assignment?->due_at;

        return $this->submitted_at !== null && $due !== null && $this->submitted_at->greaterThan($due);
    }
}
