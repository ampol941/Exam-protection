<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * หนึ่งคาบเรียนในสมุดเช็คชื่อ
 */
class AttendanceSession extends Model
{
    protected $fillable = ['course_id', 'date', 'period'];

    protected function casts(): array
    {
        return ['date' => 'date'];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function records(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class);
    }
}
