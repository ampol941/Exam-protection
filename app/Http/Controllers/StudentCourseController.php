<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\ExamSession;
use App\Models\Student;
use App\Services\StudentAccess;
use App\Services\StudentExamCards;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * รายวิชาฝั่งนักเรียน: ข้อสอบของวิชานี้ที่ครูเปิดให้เห็น เข้าสอบผ่าน /exams/{exam}/join เหมือนเดิม
 */
class StudentCourseController extends Controller
{
    public function show(Course $course, StudentAccess $access, StudentExamCards $cards)
    {
        /** @var Student $student */
        $student = Auth::guard('student_account')->user();
        abort_unless($access->canViewCourse($student, $course), 404);

        $course->load(['subject', 'term', 'owner:id,name']);
        $examIds = $course->items()->where('is_published', true)->pluck('itemable_id');
        $exams = ExamSession::query()
            ->whereIn('id', $examIds)
            ->with(['form' => fn ($q) => $q->withCount('questions')])
            ->get()
            ->filter(fn (ExamSession $e) => $e->form)
            // เรียงตามที่ครูจัดในรายวิชา
            ->sortBy(fn (ExamSession $e) => $examIds->search($e->id))
            ->values();
        $items = $cards->build($student, $exams);

        return Inertia::render('student/course', [
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'description' => $course->description,
                'subject_code' => $course->subject->code,
                'subject_name' => $course->subject->name,
                'term' => $course->term->label,
                'teacher' => $course->owner->name,
                'archived' => $course->status === 'archived',
            ],
            'exams' => $items,
        ]);
    }
}
