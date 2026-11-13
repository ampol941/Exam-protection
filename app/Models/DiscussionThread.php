<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * กระทู้ในกระดานถามตอบของรายวิชา ผู้เขียนเป็นครู (user) หรือนักเรียน (student)
 */
class DiscussionThread extends Model
{
    protected $fillable = ['course_id', 'author_type', 'author_id', 'title', 'body', 'pinned', 'locked', 'posts_count', 'last_post_at'];

    protected function casts(): array
    {
        return ['pinned' => 'boolean', 'locked' => 'boolean', 'last_post_at' => 'datetime'];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function author(): MorphTo
    {
        return $this->morphTo();
    }

    public function posts(): HasMany
    {
        return $this->hasMany(DiscussionPost::class)->orderBy('id');
    }

    public function isAuthoredBy(Model $actor): bool
    {
        return $this->author_type === $actor->getMorphClass() && (int) $this->author_id === (int) $actor->getKey();
    }
}
