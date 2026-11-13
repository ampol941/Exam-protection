<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attachment;
use App\Models\Lesson;
use App\Services\StudentAccess;
use Illuminate\Support\Facades\Storage;

/**
 * เปิดไฟล์แนบ ตรวจสิทธิ์ตามชนิดของเจ้าของไฟล์ (บทเรียน โจทย์งาน หรืองานที่นักเรียนส่ง)
 */
class AttachmentController extends Controller
{
    public function show(Attachment $attachment, StudentAccess $access)
    {
        $owner = $attachment->attachable;
        $teacher = auth('web')->user();
        $student = auth('student_account')->user();

        $allowed = match (true) {
            // บทเรียนและโจทย์งาน: ครูเจ้าของรายวิชา หรือนักเรียนที่ลงทะเบียนและรายการเปิดให้เห็นแล้ว
            $owner instanceof Lesson, $owner instanceof Assignment => $owner->course->isOwnedBy($teacher)
                || ($student && $access->canViewCourse($student, $owner->course) && $owner->item?->is_published),
            // งานที่นักเรียนส่ง: ครูเจ้าของรายวิชา หรือนักเรียนเจ้าของงานเท่านั้น
            $owner instanceof AssignmentSubmission => $owner->assignment->course->isOwnedBy($teacher)
                || ($student && (int) $owner->student_id === (int) $student->id),
            default => abort(404),
        };
        abort_unless($allowed, $teacher || $student ? 403 : 401);

        $disk = Storage::disk($attachment->disk);
        abort_unless($disk->exists($attachment->path), 404);

        $inline = in_array($attachment->mime_type, Attachment::INLINE_MIME, true);

        return $disk->response($attachment->path, $attachment->original_name, [
            'Content-Type' => $attachment->mime_type,
            'Cache-Control' => 'private, max-age=0',
        ], $inline ? 'inline' : 'attachment');
    }
}
