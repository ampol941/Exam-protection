<?php

namespace App\Services;

use Illuminate\Support\Collection;

/**
 * เรียงผู้เข้าสอบในหน้าคุมสอบ
 *
 * ทำใน PHP ไม่ใช่ SQL เพราะ collation ของฐานข้อมูลเรียงชื่อไทยไม่ถูก
 * (คำนำหน้าทำให้ชื่อไปกองรวมกัน และสระหน้าอย่าง เ แ โ ใ ไ ต้องนับตามพยัญชนะที่ตามมา)
 */
class ParticipantSorter
{
    public const DEFAULT_FIELD = 'number';

    private const NATURAL_FIELDS = ['number', 'room'];
    private const NUMERIC_FIELDS = ['score', 'correct', 'wrong', 'cheat_count'];

    private const NAME_PREFIX = '/^(?:นางสาว|นาง|นาย|น\.ส\.|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง|(?:mrs|mr|ms|miss)(?:\.\s*|\s+))\s*/iu';

    public static function isSortable(string $field): bool
    {
        return $field === 'name'
            || in_array($field, self::NATURAL_FIELDS, true)
            || in_array($field, self::NUMERIC_FIELDS, true);
    }

    /**
     * คืนรายการที่เรียงแล้ว ถ้าค่าเท่ากันจะเรียงตามรหัสนักเรียนเสมอ เพื่อให้ลำดับไม่สลับไปมาตอนรีเฟรช
     * คนที่ยังไม่มีค่า (เช่น ยังไม่มีคะแนน) อยู่ท้ายเสมอไม่ว่าจะเรียงทางไหน
     */
    public function sort(Collection $rows, string $field, string $direction): Collection
    {
        $sign = $direction === 'desc' ? -1 : 1;
        $nameKeys = $field === 'name'
            ? $rows->mapWithKeys(fn ($row) => [$row->id => self::nameKey((string) $row->name)])
            : collect();

        return $rows->sort(function ($a, $b) use ($field, $sign, $nameKeys) {
            $result = match (true) {
                $field === 'name' => $sign * strcmp($nameKeys[$a->id], $nameKeys[$b->id]),
                in_array($field, self::NATURAL_FIELDS, true) => $sign * strnatcasecmp((string) $a->{$field}, (string) $b->{$field}),
                default => self::compareNumeric($a->{$field}, $b->{$field}, $sign),
            };

            return $result ?: strnatcasecmp((string) $a->number, (string) $b->number);
        })->values();
    }

    /**
     * คีย์เรียงชื่อแบบ ก-ฮ: ไม่นับคำนำหน้าและวรรณยุกต์ และนับสระหน้าตามพยัญชนะที่ตามมา (เอก → อเก)
     * รหัส Unicode ของพยัญชนะไทยเรียงตาม ก-ฮ อยู่แล้ว จึงเทียบด้วย strcmp ได้
     */
    public static function nameKey(string $name): string
    {
        $name = trim(preg_replace('/\s+/u', ' ', $name));
        $withoutPrefix = preg_replace(self::NAME_PREFIX, '', $name);
        $key = $withoutPrefix !== '' ? $withoutPrefix : $name;

        $key = preg_replace('/[\x{0E47}-\x{0E4E}]/u', '', $key);
        $key = preg_replace('/^([เแโใไ])([ก-ฮ])/u', '$2$1', $key);

        return mb_strtolower($key);
    }

    private static function compareNumeric(mixed $a, mixed $b, int $sign): int
    {
        if ($a === null || $b === null) {
            return ($a === null) <=> ($b === null);
        }

        return $sign * ((float) $a <=> (float) $b);
    }
}
