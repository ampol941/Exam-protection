<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class DiscussionPost extends Model
{
    protected $fillable = ['discussion_thread_id', 'author_type', 'author_id', 'body'];

    public function thread(): BelongsTo
    {
        return $this->belongsTo(DiscussionThread::class, 'discussion_thread_id');
    }

    public function author(): MorphTo
    {
        return $this->morphTo();
    }

    public function isAuthoredBy(Model $actor): bool
    {
        return $this->author_type === $actor->getMorphClass() && (int) $this->author_id === (int) $actor->getKey();
    }
}
