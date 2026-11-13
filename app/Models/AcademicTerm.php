<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * ภาคเรียน เช่น 2/2569 มีภาคปัจจุบันได้ภาคเดียว
 */
class AcademicTerm extends Model
{
    public const SEMESTERS = [1 => '1', 2 => '2', 3 => 'ฤดูร้อน'];

    protected $fillable = ['year', 'semester', 'starts_on', 'ends_on', 'is_current'];

    protected $appends = ['label'];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'semester' => 'integer',
            'starts_on' => 'date',
            'ends_on' => 'date',
            'is_current' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saved(function (AcademicTerm $term) {
            if ($term->is_current) {
                static::whereKeyNot($term->id)->where('is_current', true)->update(['is_current' => false]);
            }
        });
    }

    public function courses(): HasMany
    {
        return $this->hasMany(Course::class);
    }

    protected function label(): Attribute
    {
        return Attribute::get(fn () => (self::SEMESTERS[$this->semester] ?? $this->semester).'/'.$this->year);
    }

    public static function current(): ?self
    {
        return static::where('is_current', true)->first();
    }

    /**
     * ตัวเลือกภาคเรียน ภาคล่าสุดก่อน
     */
    public static function options()
    {
        return static::orderByDesc('year')->orderByDesc('semester')->get()
            ->map(fn (AcademicTerm $t) => ['id' => $t->id, 'label' => $t->label, 'is_current' => $t->is_current]);
    }
}
