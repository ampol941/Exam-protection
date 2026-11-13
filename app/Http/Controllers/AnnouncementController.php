<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use App\Models\Course;
use App\Services\CourseNotifier;
use Illuminate\Http\Request;

/**
 * ประกาศของรายวิชา ครูเขียน นักเรียนเห็นที่หน้ารายวิชาและได้รับแจ้งเตือน
 */
class AnnouncementController extends Controller
{
    public function store(Request $request, Course $course, CourseNotifier $notifier)
    {
        CourseController::ensureOwner($course);
        $announcement = $course->announcements()->create($this->validated($request) + ['user_id' => $request->user()->id]);

        $notifier->toStudents($course, 'announcement', "ประกาศ: {$announcement->title}", $course->title, route('student.courses.show', $course, false));

        return back()->with('success', 'ลงประกาศแล้ว');
    }

    public function update(Request $request, Course $course, Announcement $announcement)
    {
        CourseController::ensureOwner($course);
        $announcement->update($this->validated($request));

        return back()->with('success', 'บันทึกประกาศแล้ว');
    }

    public function destroy(Course $course, Announcement $announcement)
    {
        CourseController::ensureOwner($course);
        $announcement->delete();

        return back()->with('success', 'ลบประกาศแล้ว');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['nullable', 'string', 'max:10000'],
            'pinned' => ['sometimes', 'boolean'],
        ], ['title.required' => 'กรุณาระบุหัวข้อประกาศ']);
    }

    public static function forClient(Course $course): array
    {
        return $course->announcements()->with('author:id,name')
            ->orderByDesc('pinned')->orderByDesc('created_at')->limit(50)->get()
            ->map(fn (Announcement $a) => [
                'id' => $a->id,
                'title' => $a->title,
                'body' => $a->body,
                'pinned' => $a->pinned,
                'author' => $a->author?->name,
                'created_at' => $a->created_at->toIso8601String(),
            ])->all();
    }
}
