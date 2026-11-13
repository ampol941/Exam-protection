<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Course;
use App\Models\Student;
use App\Services\AttendanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * สมุดเช็คชื่อของรายวิชา: แถว = นักเรียน, คอลัมน์ = คาบเรียน
 * เพิ่มคาบใหม่แล้วทุกคนเป็น "มา" ไว้ก่อน ครูแก้เฉพาะคนที่ขาด/สาย/ลา
 */
class AttendanceController extends Controller
{
    public function index(Course $course, AttendanceService $attendance)
    {
        CourseController::ensureOwner($course);
        $sessions = $course->attendanceSessions()->get();
        $students = $course->activeStudents();
        $records = AttendanceRecord::whereIn('attendance_session_id', $sessions->pluck('id'))->get(['attendance_session_id', 'student_id', 'status']);

        $marks = [];
        foreach ($records as $r) {
            $marks[$r->student_id][$r->attendance_session_id] = $r->status;
        }
        $summaries = $attendance->summaries($course, $students->pluck('id'));

        return Inertia::render('courses/attendance', [
            'course' => ['id' => $course->id, 'title' => $course->title],
            'sessions' => $sessions->map(fn (AttendanceSession $s) => [
                'id' => $s->id,
                'date' => $s->date->format('Y-m-d'),
                'period' => $s->period,
            ]),
            'students' => $students->map(fn (Student $s) => [
                'id' => $s->id,
                'student_number' => $s->student_number,
                'name' => $s->full_name,
                'marks' => (object) ($marks[$s->id] ?? []),
                'summary' => $summaries[$s->id],
            ]),
            'statuses' => AttendanceRecord::STATUSES,
            'minPercent' => AttendanceService::MIN_PERCENT,
        ]);
    }

    public function storeSession(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateSession($request);

        DB::transaction(function () use ($course, $data) {
            $session = $course->attendanceSessions()->create($data);
            $now = now();
            AttendanceRecord::insert($course->activeStudents()->map(fn (Student $s) => [
                'attendance_session_id' => $session->id,
                'student_id' => $s->id,
                'status' => 'present',
                'created_at' => $now,
                'updated_at' => $now,
            ])->all());
        });

        return back()->with('success', 'เพิ่มคาบเรียนแล้ว ทุกคนเป็น "มา" ไว้ก่อน แตะช่องเพื่อเปลี่ยนสถานะ');
    }

    public function updateSession(Request $request, Course $course, AttendanceSession $attendanceSession)
    {
        CourseController::ensureOwner($course);
        $attendanceSession->update($this->validateSession($request));

        return back()->with('success', 'บันทึกคาบเรียนแล้ว');
    }

    public function destroySession(Course $course, AttendanceSession $attendanceSession)
    {
        CourseController::ensureOwner($course);
        $attendanceSession->delete();

        return back()->with('success', 'ลบคาบเรียนแล้ว');
    }

    /**
     * ตั้งสถานะของนักเรียนหนึ่งคน หรือทั้งห้อง (ไม่ส่ง student_id)
     */
    public function mark(Request $request, Course $course, AttendanceSession $attendanceSession)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'student_id' => ['nullable', 'integer'],
            'status' => ['required', Rule::in(array_keys(AttendanceRecord::STATUSES))],
        ]);

        $students = isset($data['student_id'])
            ? collect([Student::findOrFail($data['student_id'])])
            : $course->activeStudents();

        foreach ($students as $student) {
            abort_unless($course->hasActiveStudent($student), 404);
            AttendanceRecord::updateOrCreate(
                ['attendance_session_id' => $attendanceSession->id, 'student_id' => $student->id],
                ['status' => $data['status']],
            );
        }

        return back();
    }

    private function validateSession(Request $request): array
    {
        return $request->validate([
            'date' => ['required', 'date'],
            'period' => ['nullable', 'string', 'max:50'],
        ], ['date.required' => 'กรุณาเลือกวันที่']);
    }
}
