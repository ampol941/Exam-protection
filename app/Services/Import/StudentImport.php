<?php

namespace App\Services\Import;

use App\Models\Classroom;
use App\Models\Student;
use Illuminate\Support\Facades\DB;

/**
 * นำเข้ารายชื่อนักเรียน (เช่น จากระบบทะเบียน) ใช้เลขประจำตัวเป็นตัวจับคู่
 *
 * - คนใหม่: สร้างบัญชีโดยยังไม่มีรหัสผ่าน นักเรียนตั้งเองที่หน้าสมัคร โดยกรอกชื่อ-นามสกุลให้ตรงกับไฟล์
 * - คนที่มีอยู่แล้ว: อัปเดตชื่อและชั้นตามไฟล์ (ข้อมูลทางการ) ถ้าเปิดตัวเลือก ไม่แตะรหัสผ่าน
 * - ย้ายชั้นแล้ว Student::booted ลงทะเบียนรายวิชาของชั้นใหม่ให้เอง
 */
class StudentImport extends SpreadsheetImport
{
    private const NAME_PREFIX = '/^(?:นางสาว|นาง|นาย|น\.ส\.|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง|(?:mrs|mr|ms|miss)(?:\.\s*|\s+))\s*/iu';

    public static function columns(): array
    {
        return [
            'student_number' => ['เลขประจำตัว', 'เลขประจำตัวนักเรียน', 'เลขประจำตัวนักศึกษา', 'รหัสนักเรียน', 'รหัสนักศึกษา', 'รหัสประจำตัว', 'student_number', 'student id', 'student_id'],
            'prefix' => ['คำนำหน้า', 'คำนำหน้าชื่อ', 'prefix', 'title'],
            'first_name' => ['ชื่อ', 'first_name', 'first name', 'firstname'],
            'last_name' => ['นามสกุล', 'last_name', 'last name', 'lastname', 'surname'],
            'full_name' => ['ชื่อ-นามสกุล', 'ชื่อ - นามสกุล', 'ชื่อสกุล', 'ชื่อ-สกุล', 'full name', 'fullname', 'name'],
            'classroom' => ['ชั้น/ห้อง', 'ชั้นห้อง', 'กลุ่มเรียน', 'class', 'classroom'],
            'level' => ['ชั้น', 'ระดับชั้น', 'ชั้นปี', 'ระดับ', 'level', 'grade'],
            'room' => ['ห้อง', 'กลุ่ม', 'room', 'section'],
        ];
    }

    protected static function keyColumn(): string
    {
        return 'student_number';
    }

    /**
     * ตรวจทุกแถวโดยยังไม่บันทึก
     *
     * @param  array<int, array{line: int, values: array<string, string>}>  $rows
     * @return array{rows: array<int, array>, counts: array<string, int>, new_classrooms: array<int, string>}
     */
    public static function analyze(array $rows, bool $updateExisting = true, bool $createClassrooms = true): array
    {
        $existing = Student::whereIn('student_number', array_map(fn ($r) => $r['values']['student_number'] ?? '', $rows))
            ->with('classroom')->get()->keyBy('student_number');
        $classrooms = Classroom::all()->keyBy(fn (Classroom $c) => $c->name."\0".$c->room);

        $seen = [];
        $newClassrooms = [];
        $result = [];

        foreach ($rows as $row) {
            $v = $row['values'];
            $errors = [];

            $number = preg_replace('/[\s-]/', '', $v['student_number'] ?? '');
            [$first, $last] = self::names($v);
            [$className, $room] = self::classroomParts($v);
            $classLabel = Classroom::makeLabel($className, $room);

            if (! preg_match('/^[0-9]{11,20}$/', $number)) {
                $errors[] = 'เลขประจำตัวต้องเป็นตัวเลข 11-20 หลัก';
            } elseif (isset($seen[$number])) {
                $errors[] = "เลขประจำตัวซ้ำกับแถว {$seen[$number]}";
            }
            $seen[$number] ??= $row['line'];

            if ($first === '' || $last === '') {
                $errors[] = 'ไม่มีชื่อหรือนามสกุล';
            } elseif (preg_match('/[0-9]/u', $first.$last)) {
                $errors[] = 'ชื่อหรือนามสกุลมีตัวเลข';
            } elseif (mb_strlen($first) > 100 || mb_strlen($last) > 100) {
                $errors[] = 'ชื่อหรือนามสกุลยาวเกิน 100 ตัวอักษร';
            }

            $classKey = $className."\0".$room;
            if ($className === '') {
                $errors[] = 'ไม่มีชั้นเรียน';
            } elseif (mb_strlen($className) > 100 || mb_strlen($room) > 20) {
                $errors[] = 'ชื่อชั้นหรือห้องยาวเกินไป';
            } elseif (! $classrooms->has($classKey)) {
                if ($createClassrooms) {
                    $newClassrooms[$classKey] = $classLabel;
                } else {
                    $errors[] = "ยังไม่มีชั้น \"{$classLabel}\" ในระบบ";
                }
            }

            $student = $existing->get($number);
            $changes = [];
            if ($student) {
                if ($student->first_name !== $first || $student->last_name !== $last) {
                    $changes[] = "ชื่อ: {$student->full_name} → {$first} {$last}";
                }
                if (($student->classroom?->label ?? '') !== $classLabel) {
                    $changes[] = 'ชั้น: '.($student->classroom?->label ?? '-')." → {$classLabel}";
                }
            }

            $action = match (true) {
                $errors !== [] => 'error',
                ! $student => 'create',
                $changes === [] => 'same',
                $updateExisting => 'update',
                default => 'skip',
            };

            $result[] = [
                'line' => $row['line'],
                'student_number' => $number,
                'first_name' => $first,
                'last_name' => $last,
                'class_name' => $className,
                'room' => $room,
                'classroom' => $classLabel,
                'action' => $action,
                'messages' => $errors ?: $changes,
            ];
        }

        $counts = array_fill_keys(['create', 'update', 'same', 'skip', 'error'], 0);
        foreach ($result as $r) {
            $counts[$r['action']]++;
        }

        return ['rows' => $result, 'counts' => $counts, 'new_classrooms' => array_values($newClassrooms)];
    }

    /**
     * บันทึกแถวที่ผ่านการตรวจ (แถวที่ผิดข้ามไป)
     *
     * @return array{created: int, updated: int, classrooms: int}
     */
    public static function apply(array $analysis): array
    {
        return DB::transaction(function () use ($analysis) {
            $stats = ['created' => 0, 'updated' => 0, 'classrooms' => 0];
            $classrooms = Classroom::all()->keyBy(fn (Classroom $c) => $c->name."\0".$c->room);

            foreach ($analysis['rows'] as $row) {
                if (! in_array($row['action'], ['create', 'update'], true)) {
                    continue;
                }

                $key = $row['class_name']."\0".$row['room'];
                if (! $classrooms->has($key)) {
                    $classrooms[$key] = Classroom::firstOrCreate(['name' => $row['class_name'], 'room' => $row['room']]);
                    $stats['classrooms'] += $classrooms[$key]->wasRecentlyCreated ? 1 : 0;
                }

                $fields = ['first_name' => $row['first_name'], 'last_name' => $row['last_name'], 'classroom_id' => $classrooms[$key]->id];
                $student = Student::where('student_number', $row['student_number'])->first();

                if ($student) {
                    $student->update($fields);
                    $stats['updated']++;
                } else {
                    Student::create($fields + ['student_number' => $row['student_number'], 'password' => null]);
                    $stats['created']++;
                }
            }

            return $stats;
        });
    }

    /**
     * ชื่อแยกช่อง หรือ "ชื่อ-นามสกุล" ช่องเดียว ตัดคำนำหน้า (นาย นางสาว ...) ออก
     *
     * @return array{0: string, 1: string}
     */
    private static function names(array $v): array
    {
        $first = trim(preg_replace(self::NAME_PREFIX, '', $v['first_name'] ?? ''));
        $last = trim($v['last_name'] ?? '');

        if (($first === '' || $last === '') && ($v['full_name'] ?? '') !== '') {
            $full = trim(preg_replace(self::NAME_PREFIX, '', $v['full_name']));
            $parts = preg_split('/\s+/u', $full, 2);
            $first = $parts[0] ?? '';
            $last = $parts[1] ?? '';
        }

        return [$first, $last];
    }

    /**
     * ชั้น/ห้องช่องเดียว ("ชอธ. 3/1") หรือ ชั้น + ห้อง แยกช่อง
     *
     * @return array{0: string, 1: string}
     */
    private static function classroomParts(array $v): array
    {
        $combined = Classroom::normalizeName($v['classroom'] ?? '');
        if ($combined !== '') {
            if (preg_match('/^(.*?)\s*(\d+\s*\/\s*\d+)$/u', $combined, $m) && $m[1] !== '') {
                return [Classroom::normalizeName($m[1]), preg_replace('/\s+/', '', $m[2])];
            }

            return [$combined, ''];
        }

        return [Classroom::normalizeName($v['level'] ?? ''), Classroom::normalizeName($v['room'] ?? '')];
    }

    /**
     * ไฟล์ตัวอย่างสำหรับดาวน์โหลด
     */
    public static function template(): string
    {
        $path = self::tempPath('ตัวอย่างนำเข้านักเรียน.xlsx');
        \Spatie\SimpleExcel\SimpleExcelWriter::create($path)
            ->addRow(['เลขประจำตัว' => '66209010001', 'คำนำหน้า' => 'นาย', 'ชื่อ' => 'สมชาย', 'นามสกุล' => 'ใจดี', 'ชั้น' => 'ชอธ.', 'ห้อง' => '3/1'])
            ->addRow(['เลขประจำตัว' => '66209010002', 'คำนำหน้า' => 'นางสาว', 'ชื่อ' => 'สมหญิง', 'นามสกุล' => 'เรียนดี', 'ชั้น' => 'ชอธ.', 'ห้อง' => '3/1'])
            ->close();

        return $path;
    }
}
