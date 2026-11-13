<?php

namespace App\Services;

use App\Models\AttendanceRecord;
use App\Models\Course;
use Illuminate\Support\Facades\DB;

/**
 * สรุปเวลาเรียน: มาและสายนับว่าเข้าเรียน ขาดและลาไม่นับ
 * ต่ำกว่าร้อยละ 80 ของคาบทั้งหมด = เสี่ยง มส. (ไม่มีสิทธิ์สอบ) ครูเป็นคนตัดสินใจกำหนด มส. ในสมุดคะแนน
 * คาบที่ยังไม่ได้บันทึกของนักเรียนคนนั้น (เช่น ลงทะเบียนทีหลัง) ไม่นับเป็นคาบทั้งหมด
 */
class AttendanceService
{
    public const MIN_PERCENT = 80;

    /**
     * @param  iterable<int>  $studentIds
     * @return array<int, array{present: int, late: int, absent: int, leave: int, total: int, percent: ?float, at_risk: bool}>
     */
    public function summaries(Course $course, iterable $studentIds): array
    {
        $studentIds = collect($studentIds)->all();
        $rows = DB::table('attendance_records as r')
            ->join('attendance_sessions as s', 's.id', '=', 'r.attendance_session_id')
            ->where('s.course_id', $course->id)
            ->whereIn('r.student_id', $studentIds)
            ->selectRaw('r.student_id, r.status, COUNT(*) as n')
            ->groupBy('r.student_id', 'r.status')
            ->get();

        $result = [];
        foreach ($studentIds as $id) {
            $counts = ['present' => 0, 'late' => 0, 'absent' => 0, 'leave' => 0];
            foreach ($rows->where('student_id', $id) as $row) {
                $counts[$row->status] = (int) $row->n;
            }
            $total = array_sum($counts);
            $attended = $counts['present'] + $counts['late'];
            $percent = $total > 0 ? round($attended * 100 / $total, 2) : null;

            $result[$id] = $counts + [
                'total' => $total,
                'percent' => $percent,
                'at_risk' => $percent !== null && $percent < self::MIN_PERCENT,
            ];
        }

        return $result;
    }

    public static function isValidStatus(string $status): bool
    {
        return array_key_exists($status, AttendanceRecord::STATUSES);
    }
}
