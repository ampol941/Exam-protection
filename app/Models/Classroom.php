<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

/**
 * ชั้นเรียน: ชื่อชั้น (เช่น ชอธ.) กับห้อง (เช่น 3/1) ห้องว่างได้
 * ใช้ label ("ชอธ. 3/1") ทุกที่ที่แสดงหรือบันทึกลงผลสอบ
 */
class Classroom extends Model
{
    protected $fillable = ['name', 'room'];

    protected $appends = ['label'];

    protected $attributes = ['room' => ''];

    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    public function forms(): BelongsToMany
    {
        return $this->belongsToMany(Form::class);
    }

    public function courses(): BelongsToMany
    {
        return $this->belongsToMany(Course::class);
    }

    protected function label(): Attribute
    {
        return Attribute::get(fn () => static::makeLabel((string) $this->name, (string) $this->room));
    }

    /**
     * room ต้องเป็น string เสมอ (null ทำให้ unique ซ้ำได้)
     */
    protected function room(): Attribute
    {
        return Attribute::set(fn (?string $value) => static::normalizeName((string) $value));
    }

    public static function makeLabel(string $name, string $room): string
    {
        return trim($name.' '.$room);
    }

    /**
     * ตัดช่องว่างซ้ำ เพื่อให้ "ม.6" กับ "ม.6 " เป็นชั้นเดียวกัน
     */
    public static function normalizeName(string $name): string
    {
        return trim(preg_replace('/\s+/u', ' ', $name));
    }

    /**
     * รายการชั้นสำหรับตัวเลือก เรียงแบบตัวเลข (3/2 มาก่อน 3/10)
     *
     * @return Collection<int, array{id: int, name: string, room: string, label: string}>
     */
    public static function options(): Collection
    {
        return static::query()->get(['id', 'name', 'room'])
            ->sortBy(fn (Classroom $c) => $c->label, SORT_NATURAL)
            ->values()
            ->map(fn (Classroom $c) => $c->only('id', 'name', 'room', 'label'));
    }
}
