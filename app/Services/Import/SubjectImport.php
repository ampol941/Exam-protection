<?php

namespace App\Services\Import;

use App\Models\Subject;
use Illuminate\Support\Facades\DB;

/**
 * นำเข้าวิชาตามหลักสูตร ใช้รหัสวิชาเป็นตัวจับคู่
 * รองรับหน่วยกิตแบบ ท-ป-น ช่องเดียว เช่น "1-3-2" = ทฤษฎี 1 ปฏิบัติ 3 หน่วยกิต 2
 */
class SubjectImport extends SpreadsheetImport
{
    public static function columns(): array
    {
        return [
            'code' => ['รหัสวิชา', 'รหัส', 'subject code', 'code', 'subject_code'],
            'name' => ['ชื่อวิชา', 'รายวิชา', 'subject name', 'name', 'subject'],
            'tpn' => ['ท-ป-น', 'ทปน', 'ท-ป-หน่วยกิต'],
            'credits' => ['หน่วยกิต', 'น', 'credit', 'credits'],
            'theory_hours' => ['ทฤษฎี', 'ท', 'ชั่วโมงทฤษฎี', 'theory'],
            'practice_hours' => ['ปฏิบัติ', 'ป', 'ชั่วโมงปฏิบัติ', 'practice'],
        ];
    }

    protected static function keyColumn(): string
    {
        return 'code';
    }

    public static function analyze(array $rows, bool $updateExisting = true): array
    {
        $existing = Subject::all()->keyBy('code');
        $seen = [];
        $result = [];

        foreach ($rows as $row) {
            $v = $row['values'];
            $errors = [];
            $code = Subject::normalizeCode($v['code'] ?? '');
            $name = trim($v['name'] ?? '');
            [$theory, $practice, $credits] = [$v['theory_hours'] ?? '', $v['practice_hours'] ?? '', $v['credits'] ?? ''];

            if (($v['tpn'] ?? '') !== '') {
                if (preg_match('/^\s*(\d+)\s*-\s*(\d+)\s*-\s*(\d+(?:\.\d+)?)\s*$/', $v['tpn'], $m)) {
                    [$theory, $practice, $credits] = [$m[1], $m[2], $m[3]];
                } else {
                    $errors[] = 'ท-ป-น ต้องเป็นรูปแบบ 1-3-2';
                }
            }

            if (strlen($code) > 20 || ! preg_match('/^[A-Z0-9][A-Z0-9.\-\/]*$/', $code)) {
                $errors[] = 'รหัสวิชาใช้ได้เฉพาะตัวเลข ตัวอักษรอังกฤษ และ . - / ไม่เกิน 20 ตัว';
            } elseif (isset($seen[$code])) {
                $errors[] = "รหัสวิชาซ้ำกับแถว {$seen[$code]}";
            }
            $seen[$code] ??= $row['line'];
            if ($name === '' || mb_strlen($name) > 255) {
                $errors[] = 'ไม่มีชื่อวิชา หรือยาวเกิน 255 ตัวอักษร';
            }
            foreach (['หน่วยกิต' => $credits, 'ชั่วโมงทฤษฎี' => $theory, 'ชั่วโมงปฏิบัติ' => $practice] as $label => $value) {
                if ($value !== '' && (! is_numeric($value) || $value < 0 || $value > 40)) {
                    $errors[] = "{$label} ต้องเป็นตัวเลข 0-40";
                }
            }

            $fields = [
                'name' => $name,
                'credits' => $credits === '' ? null : (float) $credits,
                'theory_hours' => $theory === '' ? null : (int) $theory,
                'practice_hours' => $practice === '' ? null : (int) $practice,
            ];
            $subject = $existing->get($code);
            $changes = [];
            if ($subject) {
                foreach ($fields as $field => $value) {
                    if ($value !== null && (string) $subject->{$field} !== (string) $value) {
                        $changes[] = "{$field}: {$subject->{$field}} → {$value}";
                    }
                }
            }

            $action = match (true) {
                $errors !== [] => 'error',
                ! $subject => 'create',
                $changes === [] => 'same',
                $updateExisting => 'update',
                default => 'skip',
            };

            $result[] = [
                'line' => $row['line'],
                'code' => $code,
                'name' => $name,
                'detail' => ($theory !== '' || $practice !== '' || $credits !== '') ? "{$theory}-{$practice}-{$credits}" : '',
                'fields' => $fields,
                'action' => $action,
                'messages' => $errors ?: $changes,
            ];
        }

        $counts = array_fill_keys(['create', 'update', 'same', 'skip', 'error'], 0);
        foreach ($result as $r) {
            $counts[$r['action']]++;
        }

        return ['rows' => $result, 'counts' => $counts, 'new_classrooms' => []];
    }

    public static function apply(array $analysis): array
    {
        return DB::transaction(function () use ($analysis) {
            $stats = ['created' => 0, 'updated' => 0, 'classrooms' => 0];
            foreach ($analysis['rows'] as $row) {
                if (! in_array($row['action'], ['create', 'update'], true)) {
                    continue;
                }
                // ช่องที่เว้นว่างในไฟล์ไม่ลบค่าเดิม
                $fields = array_filter($row['fields'], fn ($v) => $v !== null);
                $subject = Subject::where('code', $row['code'])->first();
                if ($subject) {
                    $subject->update($fields);
                    $stats['updated']++;
                } else {
                    Subject::create($fields + ['code' => $row['code']]);
                    $stats['created']++;
                }
            }

            return $stats;
        });
    }

    public static function template(): string
    {
        $path = self::tempPath('ตัวอย่างนำเข้าวิชา.xlsx');
        \Spatie\SimpleExcel\SimpleExcelWriter::create($path)
            ->addRow(['รหัสวิชา' => '20204-2001', 'ชื่อวิชา' => 'คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ', 'ท-ป-น' => '1-2-2'])
            ->addRow(['รหัสวิชา' => '20204-2002', 'ชื่อวิชา' => 'การเขียนโปรแกรมคอมพิวเตอร์เบื้องต้น', 'ท-ป-น' => '2-2-3'])
            ->close();

        return $path;
    }
}
