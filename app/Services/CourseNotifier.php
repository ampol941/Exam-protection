<?php

namespace App\Services;

use App\Models\Course;
use App\Models\CourseItem;
use App\Models\Student;
use App\Models\User;
use App\Notifications\CourseActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;

/**
 * ส่งการแจ้งเตือนในระบบเกี่ยวกับรายวิชา
 * แจ้งนักเรียนเฉพาะรายวิชาที่เปิดเรียนอยู่ (ฉบับร่างและจบภาคไม่แจ้ง) ลิงก์เป็น path ไม่ใส่โดเมน
 * เพราะเข้าระบบได้หลายทาง (วงแลน, Tunnel)
 */
class CourseNotifier
{
    public function toStudents(Course $course, string $kind, string $title, string $body, string $url, ?Model $except = null): void
    {
        if ($course->status !== 'published') {
            return;
        }

        $students = $course->activeStudents()
            ->reject(fn (Student $s) => $except instanceof Student && $s->is($except));

        Notification::send($students, new CourseActivity($kind, $title, $body, $url));
    }

    public function toTeacher(Course $course, string $kind, string $title, string $body, string $url, ?Model $except = null): void
    {
        $owner = $course->owner;
        if ($owner && ! ($except instanceof User && $owner->is($except))) {
            $owner->notify(new CourseActivity($kind, $title, $body, $url));
        }
    }

    /**
     * รายการใหม่ที่นักเรียนเห็นได้ในรายวิชา (บทเรียน งาน ข้อสอบ)
     */
    public function itemPublished(CourseItem $item): void
    {
        $course = $item->course;
        $itemable = $item->itemable;
        if (! $course || ! $itemable) {
            return;
        }

        [$label, $title, $url] = match ($item->itemable_type) {
            CourseItem::LESSON => ['บทเรียนใหม่', $itemable->title, route('student.lessons.show', [$course, $itemable], false)],
            CourseItem::ASSIGNMENT => ['งานใหม่', $itemable->title, route('student.assignments.show', [$course, $itemable], false)],
            default => ['ข้อสอบใหม่', $itemable->form?->title ?? $itemable->title, route('student.courses.show', $course, false)],
        };

        $this->toStudents($course, $item->itemable_type, "{$label}: {$title}", $course->title, $url);
    }
}
