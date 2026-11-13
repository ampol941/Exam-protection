<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * หน่วยการเรียน ภายในมีบทเรียนและข้อสอบเรียงกัน
 */
class CourseSection extends Model
{
    protected $fillable = ['course_id', 'title', 'description', 'order'];

    protected static function booted(): void
    {
        // ลบผ่าน model เพื่อให้บทเรียนในหน่วยถูกลบไปด้วย (ข้อสอบเดิมยังอยู่ แค่หลุดจากรายวิชา)
        static::deleting(fn (CourseSection $section) => $section->items()->get()->each->delete());
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CourseItem::class)->orderBy('order')->orderBy('id');
    }
}
