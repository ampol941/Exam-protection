<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Course;
use App\Models\Student;
use App\Notifications\CourseActivity;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * ครูดูงานที่นักเรียนส่งและให้คะแนน ทีละคน
 */
class AssignmentController extends Controller
{
    public function show(Request $request, Course $course, Assignment $assignment)
    {
        CourseController::ensureOwner($course);
        $assignment->load('attachments');

        $students = $course->enrollments()->where('status', 'active')
            ->with('student.classroom')->get()
            ->pluck('student')->filter()
            ->sortBy('student_number', SORT_NATURAL)->values();
        $submissions = $assignment->submissions()->with('attachments')->get()->keyBy('student_id');

        $rows = $students->map(function (Student $student) use ($submissions, $assignment) {
            $s = $submissions->get($student->id);

            return [
                'id' => $student->id,
                'student_number' => $student->student_number,
                'name' => $student->full_name,
                'classroom' => $student->classroom?->label,
                'status' => self::status($s),
                'late' => (bool) $s?->isLate(),
                'score' => $s?->score,
            ];
        });

        $selectedId = (int) $request->query('student', $rows->first()['id'] ?? 0);
        $selected = $students->firstWhere('id', $selectedId);
        $submission = $selected ? $submissions->get($selected->id) : null;

        return Inertia::render('courses/assignment', [
            'course' => ['id' => $course->id, 'title' => $course->title],
            'assignment' => self::forClient($assignment),
            'students' => $rows,
            'selected' => $selected ? [
                'id' => $selected->id,
                'student_number' => $selected->student_number,
                'name' => $selected->full_name,
                'classroom' => $selected->classroom?->label,
                'submission' => $submission ? [
                    'content' => $submission->content,
                    'submitted_at' => $submission->submitted_at?->toIso8601String(),
                    'late' => $submission->isLate(),
                    'score' => $submission->score,
                    'feedback' => $submission->feedback,
                    'graded_at' => $submission->graded_at?->toIso8601String(),
                    'attachments' => $submission->attachments->map->toClient(),
                ] : null,
            ] : null,
        ]);
    }

    /**
     * ให้คะแนน score = null คือคืนงานให้นักเรียนแก้และส่งใหม่ได้
     */
    public function grade(Request $request, Course $course, Assignment $assignment)
    {
        CourseController::ensureOwner($course);
        $student = Student::findOrFail((int) $request->input('student_id'));
        abort_unless($course->hasActiveStudent($student), 404);

        $data = $request->validate([
            'score' => ['nullable', 'numeric', 'min:0', 'max:'.$assignment->max_score],
            'feedback' => ['nullable', 'string', 'max:5000'],
        ], [
            'score.max' => 'คะแนนต้องไม่เกิน '.rtrim(rtrim(number_format($assignment->max_score, 2, '.', ''), '0'), '.'),
            'score.min' => 'คะแนนต้องไม่ติดลบ',
        ]);

        $graded = $data['score'] !== null;
        AssignmentSubmission::updateOrCreate(
            ['assignment_id' => $assignment->id, 'student_id' => $student->id],
            [
                'score' => $data['score'],
                'feedback' => $data['feedback'] ?? null,
                'graded_by' => $graded ? $request->user()->id : null,
                'graded_at' => $graded ? now() : null,
            ],
        );

        $student->notify(new CourseActivity(
            'graded',
            $graded ? "ตรวจงานแล้ว: {$assignment->title}" : "ครูคืนงานให้แก้ไข: {$assignment->title}",
            $graded ? 'ได้ '.rtrim(rtrim(number_format((float) $data['score'], 2, '.', ''), '0'), '.').' / '.rtrim(rtrim(number_format($assignment->max_score, 2, '.', ''), '0'), '.').' คะแนน' : $course->title,
            route('student.assignments.show', [$course, $assignment], false),
        ));

        return back()->with('success', $graded ? 'บันทึกคะแนนแล้ว' : 'คืนงานให้นักเรียนแก้ไขแล้ว');
    }

    public static function status(?AssignmentSubmission $s): string
    {
        return match (true) {
            $s?->score !== null => 'graded',
            (bool) $s?->isSubmitted() => 'submitted',
            default => 'missing',
        };
    }

    public static function forClient(Assignment $assignment): array
    {
        return [
            'id' => $assignment->id,
            'title' => $assignment->title,
            'instructions' => $assignment->instructions,
            'max_score' => $assignment->max_score,
            'due_at' => $assignment->due_at?->toIso8601String(),
            // ค่าสำหรับช่อง datetime-local (เวลาไทย)
            'due_at_input' => $assignment->due_at?->format('Y-m-d\TH:i'),
            'allow_late' => $assignment->allow_late,
            'attachments' => $assignment->attachments->map->toClient(),
        ];
    }
}
