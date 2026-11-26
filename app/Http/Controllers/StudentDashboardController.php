<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Services\StudentAccess;
use App\Services\StudentExamCards;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * หน้าหลักของนักเรียน: ข้อมูลของตัวเอง รายวิชา และข้อสอบทั้งหมดที่เข้าสอบได้ (ของชั้นเรียนและของรายวิชา)
 */
class StudentDashboardController extends Controller
{
    public function index(StudentAccess $access, StudentExamCards $cards)
    {
        /** @var Student $student */
        $student = Auth::guard('student_account')->user()->load('classroom');

        $exams = $access->exams($student)
            ->with(['form' => fn ($q) => $q->withCount('questions')])
            ->latest()
            ->get();
        $items = $cards->build($student, $exams);

        $courses = $access->courses($student)
            ->with(['subject:id,code,name', 'term', 'owner:id,name'])
            ->withCount(['items' => fn ($q) => $q->where('is_published', true)])
            ->get()
            ->sortBy([['status', 'desc'], ['title', 'asc']]);
        $pendingByCourse = $items
            ->filter(fn ($e) => $e['subject'] && in_array($e['status'], StudentExamCards::PENDING, true) && ! $e['closed'])
            ->countBy(fn ($e) => $e['subject']['course_id']);

        return Inertia::render('student/dashboard', [
            'courses' => $courses->map(fn ($c) => [
                'id' => $c->id,
                'title' => $c->title,
                'subject_code' => $c->subject->code,
                'term' => $c->term->label,
                'teacher' => $c->owner->name,
                'archived' => $c->status === 'archived',
                'exams_count' => (int) $c->items_count,
                'pending_count' => (int) ($pendingByCourse[$c->id] ?? 0),
            ])->values(),
            'student' => [
                'student_number' => $student->student_number,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
                'classroom' => $student->classroom?->label,
            ],
            'pending' => $items->filter(fn ($e) => in_array($e['status'], StudentExamCards::PENDING, true))->values(),
            'done' => $items->filter(fn ($e) => in_array($e['status'], StudentExamCards::DONE, true))->values(),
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
