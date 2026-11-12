<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\CourseSection;
use App\Models\Form;
use App\Models\Lesson;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Services\AttachmentStorage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * เนื้อหาในรายวิชา: หน่วยการเรียน บทเรียน งานที่มอบหมาย (พร้อมไฟล์แนบ) และการนำแบบทดสอบเข้ารายวิชา
 * ทุก action ตรวจว่าเป็นเจ้าของรายวิชา และ route ใช้ scopeBindings ให้หน่วย/รายการ/บทเรียนต้องอยู่ในรายวิชานั้น
 */
class CourseContentController extends Controller
{
    public const MAX_FILES = 10;

    // ---------- หน่วยการเรียน ----------

    public function storeSection(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateSection($request);

        $course->sections()->create($data + ['order' => (int) $course->sections()->max('order') + 1]);

        return back()->with('success', 'เพิ่มหน่วยการเรียนแล้ว');
    }

    public function updateSection(Request $request, Course $course, CourseSection $section)
    {
        CourseController::ensureOwner($course);
        $section->update($this->validateSection($request));

        return back()->with('success', 'บันทึกหน่วยการเรียนแล้ว');
    }

    public function moveSection(Request $request, Course $course, CourseSection $section)
    {
        CourseController::ensureOwner($course);
        $this->swapWithNeighbour($course->sections()->get(), $section, $request->validate(['direction' => ['required', Rule::in(['up', 'down'])]])['direction']);

        return back();
    }

    public function destroySection(Course $course, CourseSection $section)
    {
        CourseController::ensureOwner($course);
        if ($course->sections()->count() <= 1) {
            return back()->with('error', 'รายวิชาต้องมีอย่างน้อย 1 หน่วย');
        }
        $section->delete();

        return back()->with('success', 'ลบหน่วยการเรียนแล้ว');
    }

    // ---------- บทเรียน ----------

    public function storeLesson(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateLesson($request, $course);

        DB::transaction(function () use ($course, $data, $request) {
            $lesson = $course->lessons()->create(collect($data)->only('title', 'content', 'video_url')->all());
            $course->items()->create([
                'course_section_id' => $data['section_id'],
                'itemable_type' => CourseItem::LESSON,
                'itemable_id' => (string) $lesson->id,
                'order' => $this->nextOrder($data['section_id']),
                'is_published' => $data['is_published'] ?? true,
            ]);
            AttachmentStorage::store($lesson, $request->file('files', []), "lessons/{$lesson->id}");
        });

        return back()->with('success', 'เพิ่มบทเรียนแล้ว');
    }

    public function updateLesson(Request $request, Course $course, Lesson $lesson)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateLesson($request, $course, $lesson);

        DB::transaction(function () use ($lesson, $data, $request) {
            $lesson->update(collect($data)->only('title', 'content', 'video_url')->all());

            $item = $lesson->item;
            $changes = ['is_published' => $data['is_published'] ?? $item->is_published];
            if ((int) $item->course_section_id !== (int) $data['section_id']) {
                $changes += ['course_section_id' => $data['section_id'], 'order' => $this->nextOrder($data['section_id'])];
            }
            $item->update($changes);

            if (! empty($data['remove_attachment_ids'])) {
                $lesson->attachments()->whereIn('id', $data['remove_attachment_ids'])->get()->each->delete();
            }
            AttachmentStorage::store($lesson, $request->file('files', []), "lessons/{$lesson->id}");
        });

        return back()->with('success', 'บันทึกบทเรียนแล้ว');
    }

    // ---------- งานที่มอบหมาย ----------

    public function storeAssignment(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateAssignment($request, $course);

        DB::transaction(function () use ($course, $data, $request) {
            $assignment = $course->assignments()->create($this->assignmentFields($data));
            $course->items()->create([
                'course_section_id' => $data['section_id'],
                'itemable_type' => CourseItem::ASSIGNMENT,
                'itemable_id' => (string) $assignment->id,
                'order' => $this->nextOrder($data['section_id']),
                'is_published' => $data['is_published'] ?? true,
            ]);
            AttachmentStorage::store($assignment, $request->file('files', []), "assignments/{$assignment->id}");
        });

        return back()->with('success', 'เพิ่มงานแล้ว');
    }

    public function updateAssignment(Request $request, Course $course, Assignment $assignment)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateAssignment($request, $course, $assignment);

        DB::transaction(function () use ($assignment, $data, $request) {
            $assignment->update($this->assignmentFields($data));

            $item = $assignment->item;
            $changes = ['is_published' => $data['is_published'] ?? $item->is_published];
            if ((int) $item->course_section_id !== (int) $data['section_id']) {
                $changes += ['course_section_id' => $data['section_id'], 'order' => $this->nextOrder($data['section_id'])];
            }
            $item->update($changes);

            if (! empty($data['remove_attachment_ids'])) {
                $assignment->attachments()->whereIn('id', $data['remove_attachment_ids'])->get()->each->delete();
            }
            AttachmentStorage::store($assignment, $request->file('files', []), "assignments/{$assignment->id}");
        });

        return back()->with('success', 'บันทึกงานแล้ว');
    }

    private function assignmentFields(array $data): array
    {
        return [
            'title' => $data['title'],
            'instructions' => $data['instructions'] ?? null,
            'max_score' => $data['max_score'],
            'due_at' => $data['due_at'] ?? null,
            'allow_late' => $data['allow_late'] ?? true,
        ];
    }

    // ---------- ข้อสอบ ----------

    public function attachExam(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'section_id' => ['required', 'integer', Rule::exists('course_sections', 'id')->where('course_id', $course->id)],
            'form_id' => ['required', 'string'],
        ]);

        $form = Form::whereKey($data['form_id'])->where('owner_id', $course->owner_id)->first();
        if (! $form) {
            throw ValidationException::withMessages(['form_id' => 'ไม่พบแบบทดสอบนี้ในบัญชีของคุณ']);
        }
        $exam = $form->defaultExamSession();

        if (CourseItem::where('itemable_type', CourseItem::EXAM)->where('itemable_id', $exam->id)->exists()) {
            throw ValidationException::withMessages(['form_id' => 'แบบทดสอบนี้อยู่ในรายวิชาอื่นแล้ว']);
        }

        $course->items()->create([
            'course_section_id' => $data['section_id'],
            'itemable_type' => CourseItem::EXAM,
            'itemable_id' => $exam->id,
            'order' => $this->nextOrder($data['section_id']),
        ]);

        return back()->with('success', 'เพิ่มข้อสอบเข้ารายวิชาแล้ว');
    }

    // ---------- รายการในหน่วย ----------

    public function updateItem(Request $request, Course $course, CourseItem $item)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'is_published' => ['sometimes', 'boolean'],
            'direction' => ['sometimes', Rule::in(['up', 'down'])],
        ]);

        if (array_key_exists('is_published', $data)) {
            $item->update(['is_published' => $data['is_published']]);
        }
        if (isset($data['direction'])) {
            $this->swapWithNeighbour($item->section->items()->get(), $item, $data['direction']);
        }

        return back();
    }

    public function destroyItem(Course $course, CourseItem $item)
    {
        CourseController::ensureOwner($course);
        $item->delete();

        return back()->with('success', match ($item->itemable_type) {
            CourseItem::EXAM => 'นำข้อสอบออกจากรายวิชาแล้ว ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ',
            CourseItem::ASSIGNMENT => 'ลบงานแล้ว',
            default => 'ลบบทเรียนแล้ว',
        });
    }

    // ---------- ตัวช่วย ----------

    private function validateSection(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ], ['title.required' => 'กรุณาระบุชื่อหน่วย']);
    }

    private function validateLesson(Request $request, Course $course, ?Lesson $lesson = null): array
    {
        $slots = AttachmentStorage::remainingSlots($lesson, self::MAX_FILES, (array) $request->input('remove_attachment_ids', []));

        return $request->validate([
            'section_id' => ['required', 'integer', Rule::exists('course_sections', 'id')->where('course_id', $course->id)],
            'title' => ['required', 'string', 'max:255'],
            'content' => ['nullable', 'string', 'max:100000'],
            // http(s) เท่านั้น กันลิงก์ javascript: ในหน้านักเรียน
            'video_url' => ['nullable', 'string', 'max:500', 'url:http,https'],
            'is_published' => ['sometimes', 'boolean'],
            ...AttachmentStorage::rules($slots),
        ], [
            'title.required' => 'กรุณาระบุชื่อบทเรียน',
            'video_url.url' => 'ลิงก์วิดีโอต้องขึ้นต้นด้วย http:// หรือ https://',
            ...AttachmentStorage::messages(self::MAX_FILES),
        ]);
    }

    private function validateAssignment(Request $request, Course $course, ?Assignment $assignment = null): array
    {
        $slots = AttachmentStorage::remainingSlots($assignment, self::MAX_FILES, (array) $request->input('remove_attachment_ids', []));

        return $request->validate([
            'section_id' => ['required', 'integer', Rule::exists('course_sections', 'id')->where('course_id', $course->id)],
            'title' => ['required', 'string', 'max:255'],
            'instructions' => ['nullable', 'string', 'max:100000'],
            'max_score' => ['required', 'numeric', 'min:0.5', 'max:1000'],
            'due_at' => ['nullable', 'date'],
            'allow_late' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            ...AttachmentStorage::rules($slots),
        ], [
            'title.required' => 'กรุณาระบุชื่องาน',
            'max_score.required' => 'กรุณาระบุคะแนนเต็ม',
            'max_score.min' => 'คะแนนเต็มต้องมากกว่า 0',
            ...AttachmentStorage::messages(self::MAX_FILES),
        ]);
    }

    private function nextOrder(int $sectionId): int
    {
        return (int) CourseItem::where('course_section_id', $sectionId)->max('order') + 1;
    }

    /**
     * สลับลำดับกับรายการข้างเคียง และเรียงเลขใหม่ทั้งชุด (กันเลขซ้ำจากข้อมูลเก่า)
     */
    private function swapWithNeighbour($siblings, $target, string $direction): void
    {
        $list = $siblings->values();
        $index = $list->search(fn ($m) => $m->is($target));
        $other = $direction === 'up' ? $index - 1 : $index + 1;
        if ($index === false || $other < 0 || $other >= $list->count()) {
            return;
        }

        $ordered = $list->all();
        [$ordered[$index], $ordered[$other]] = [$ordered[$other], $ordered[$index]];

        DB::transaction(function () use ($ordered) {
            foreach (array_values($ordered) as $i => $model) {
                if ((int) $model->order !== $i + 1) {
                    $model->update(['order' => $i + 1]);
                }
            }
        });
    }
}
