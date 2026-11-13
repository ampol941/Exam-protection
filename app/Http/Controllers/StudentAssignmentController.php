<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Course;
use App\Models\Student;
use App\Services\AttachmentStorage;
use App\Services\StudentAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * นักเรียนดูโจทย์และส่งงาน แก้ไขส่งใหม่ได้จนกว่าครูจะตรวจ (หรือเลยกำหนดส่งในงานที่ไม่รับงานช้า)
 */
class StudentAssignmentController extends Controller
{
    public function __construct(private StudentAccess $access) {}

    public function show(Course $course, Assignment $assignment)
    {
        $student = $this->student();
        $this->ensureVisible($student, $course, $assignment);
        $assignment->load('attachments');
        $submission = $this->submission($assignment, $student);

        return Inertia::render('student/assignment', [
            'course' => ['id' => $course->id, 'title' => $course->title, 'archived' => $course->status === 'archived'],
            'assignment' => AssignmentController::forClient($assignment),
            'submission' => $submission ? [
                'content' => $submission->content,
                'submitted_at' => $submission->submitted_at?->toIso8601String(),
                'late' => $submission->isLate(),
                'graded' => $submission->score !== null,
                'score' => $submission->score,
                'feedback' => $submission->score !== null ? $submission->feedback : null,
                'attachments' => $submission->attachments->map->toClient(),
            ] : null,
            'canSubmit' => $this->canSubmit($course, $assignment, $submission),
            'maxFiles' => Assignment::MAX_SUBMISSION_FILES,
        ]);
    }

    public function submit(Request $request, Course $course, Assignment $assignment)
    {
        $student = $this->student();
        $this->ensureVisible($student, $course, $assignment);

        DB::transaction(function () use ($request, $course, $assignment, $student) {
            // ล็อกแถว กันกดส่งซ้อนกันจนไฟล์เกินจำนวน
            $submission = AssignmentSubmission::where('assignment_id', $assignment->id)
                ->where('student_id', $student->id)->lockForUpdate()->first();

            if (! $this->canSubmit($course, $assignment, $submission)) {
                throw ValidationException::withMessages(['content' => $submission?->score !== null
                    ? 'ครูตรวจงานนี้แล้ว แก้ไขไม่ได้'
                    : 'เลยกำหนดส่งแล้ว งานนี้ไม่รับงานส่งช้า']);
            }

            $removeIds = (array) $request->input('remove_attachment_ids', []);
            $slots = AttachmentStorage::remainingSlots($submission, Assignment::MAX_SUBMISSION_FILES, $removeIds);
            $data = $request->validate([
                'content' => ['nullable', 'string', 'max:100000'],
                ...AttachmentStorage::rules($slots),
            ], AttachmentStorage::messages(Assignment::MAX_SUBMISSION_FILES));

            $keptFiles = $submission ? $submission->attachments()->whereNotIn('id', $removeIds ?: [0])->count() : 0;
            if (blank($data['content'] ?? null) && $keptFiles === 0 && empty($request->file('files'))) {
                throw ValidationException::withMessages(['content' => 'พิมพ์คำตอบหรือแนบไฟล์อย่างน้อยหนึ่งอย่าง']);
            }

            $submission ??= new AssignmentSubmission(['assignment_id' => $assignment->id, 'student_id' => $student->id]);
            $submission->fill(['content' => $data['content'] ?? null, 'submitted_at' => now()])->save();

            if ($removeIds) {
                $submission->attachments()->whereIn('id', $removeIds)->get()->each->delete();
            }
            AttachmentStorage::store($submission, $request->file('files', []), "submissions/{$assignment->id}/{$student->id}");
        });

        return back()->with('success', 'ส่งงานแล้ว');
    }

    private function canSubmit(Course $course, Assignment $assignment, ?AssignmentSubmission $submission): bool
    {
        return $course->status !== 'archived' && $assignment->acceptsSubmissionFrom($submission);
    }

    private function submission(Assignment $assignment, Student $student): ?AssignmentSubmission
    {
        return AssignmentSubmission::with('attachments')
            ->where('assignment_id', $assignment->id)->where('student_id', $student->id)->first();
    }

    private function ensureVisible(Student $student, Course $course, Assignment $assignment): void
    {
        abort_unless($this->access->canViewCourse($student, $course) && $assignment->item?->is_published, 404);
    }

    private function student(): Student
    {
        return Auth::guard('student_account')->user();
    }
}
