<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

class Lesson extends Model
{
    protected $fillable = ['course_id', 'title', 'content', 'video_url'];

    protected static function booted(): void
    {
        static::deleting(fn (Lesson $lesson) => $lesson->attachments()->get()->each->delete());
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function item(): MorphOne
    {
        return $this->morphOne(CourseItem::class, 'itemable');
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable');
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }

    /**
     * ลิงก์ YouTube → ลิงก์ฝังแบบไม่ใช้คุกกี้ติดตาม ลิงก์อื่นคืน null (แสดงเป็นปุ่มเปิดลิงก์แทน)
     */
    public static function youtubeEmbedUrl(?string $url): ?string
    {
        if (! $url) {
            return null;
        }

        $pattern = '~^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})~';

        return preg_match($pattern, $url, $m) ? 'https://www.youtube-nocookie.com/embed/'.$m[1] : null;
    }
}
