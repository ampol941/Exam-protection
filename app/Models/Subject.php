<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * วิชาตามหลักสูตร (รหัสวิชาไม่ซ้ำ) เปิดสอนได้หลายครั้งเป็น Course
 */
class Subject extends Model
{
    protected $fillable = ['code', 'name', 'credits', 'theory_hours', 'practice_hours'];

    protected function casts(): array
    {
        return ['credits' => 'float'];
    }

    public function courses(): HasMany
    {
        return $this->hasMany(Course::class);
    }

    public static function normalizeCode(string $code): string
    {
        return strtoupper(preg_replace('/\s+/u', '', $code));
    }
}
