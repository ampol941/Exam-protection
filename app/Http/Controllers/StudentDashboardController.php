<?php

namespace App\Http\Controllers;

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Student;
use App\Services\CourseProgressService;
use App\Services\ExamAttemptService;
use App\Services\ExamTimeService;
use App\Services\StudentAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * หน้าหลักของนักเรียน: ข้อมูลของตัวเองและข้อสอบที่ครูมอบให้ชั้น
 */
class StudentDashboardController extends Controller
{
    public function index(ExamTimeService $timer, StudentAccess $access, CourseProgressService $progress)
    {
        /** @var Student $student */
        $student = Auth::guard('student_account')->user()->load('classroom');

        $exams = $access->exams($student)
            ->with(['form' => fn ($q) => $q->withCount('questions')])
            ->latest()
            ->get();

        // รอบล่าสุดของแต่ละข้อสอบ (keyBy เก็บแถวหลังสุด) และคะแนนที่ใช้รวมรอบสอบแก้
        $participants = ExamParticipant::query()
            ->where('student_id', $student->id)
            ->whereIn('exam_session_id', $exams->pluck('id'))
            ->orderBy('attempt')
            ->get()
            ->keyBy('exam_session_id');
        $attempts = app(ExamAttemptService::class);
        $summaries = $attempts->summaries($exams->pluck('id'), [$student->id]);
        $retakeable = $attempts->retakeAvailable($student->id, $exams->pluck('id'));

        $items = $exams->map(function (ExamSession $exam) use ($participants, $timer, $summaries, $retakeable, $student) {
            $participant = $participants->get($exam->id);
            $status = isset($retakeable[$exam->id]) ? 'retake' : ($participant?->status ?? 'not_started');
            $summary = $summaries[$exam->id][$student->id] ?? null;

            return [
                'id' => $exam->id,
                'title' => $exam->form->title,
                'description' => $exam->form->description,
                'questions_count' => (int) $exam->form->questions_count,
                'time_limit_minutes' => $timer->limitMinutes($exam),
                'status' => $status,
                // เผยแพร่ผลแล้ว: คนที่ยังไม่เริ่มสอบเข้าไม่ได้ เพราะเห็นเฉลยของเพื่อนได้แล้ว
                'closed' => $exam->resultsReleased() && in_array($status, ['not_started'], true),
                'score' => $summary && $summary['score'] !== null && ($exam->form->show_score_immediately || $exam->resultsReleased())
                    ? $summary['score']
                    : null,
                'pass_score' => $exam->form->pass_score,
            ];
        });

        $courses = $access->courses($student)
            ->with(['subject:id,code,name', 'term', 'owner:id,name'])
            ->get()
            ->sortBy([['status', 'desc'], ['title', 'asc']]);
        $percent = $progress->forStudent($student->id, $courses->pluck('id'));

        return Inertia::render('student/dashboard', [
            'courses' => $courses->map(fn ($c) => [
                'id' => $c->id,
                'title' => $c->title,
                'subject_code' => $c->subject->code,
                'term' => $c->term->label,
                'teacher' => $c->owner->name,
                'archived' => $c->status === 'archived',
                'progress' => $percent[$c->id],
            ])->values(),
            'student' => [
                'student_number' => $student->student_number,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
                'classroom' => $student->classroom?->label,
            ],
            'pending' => $items->filter(fn ($e) => in_array($e['status'], ['not_started', 'started', 'paused', 'retake'], true))->values(),
            'done' => $items->filter(fn ($e) => in_array($e['status'], ['finished', 'banned'], true))->values(),
        ]);
    }

    public function updatePassword(Request $request)
    {
        /** @var Student $student */
        $student = Auth::guard('student_account')->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [
            'password.confirmed' => 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน',
            'password.min' => 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร',
        ]);

        if (! Hash::check($validated['current_password'], $student->password)) {
            throw ValidationException::withMessages(['current_password' => 'รหัสผ่านเดิมไม่ถูกต้อง']);
        }

        $student->update(['password' => $validated['password']]);

        return back()->with('success', 'เปลี่ยนรหัสผ่านแล้ว');
    }
}
