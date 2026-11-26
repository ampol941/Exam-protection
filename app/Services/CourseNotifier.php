<?php

namespace App\Services;

use App\Models\Course;
use App\Models\CourseItem;
use App\Notifications\CourseActivity;
use Illuminate\Support\Facades\Notification;

/**
 * แจ้งเตือนนักเรียนในรายวิชา (กระดิ่ง) เมื่อมีข้อสอบใหม่
 * แจ้งเฉพาะรายวิชาที่เปิดสอบอยู่ (ฉบับร่างและจบภาคไม่แจ้ง) ลิงก์เป็น path ไม่ใส่โดเมน
 * เพราะเข้าระบบได้หลายทาง (วงแลน, Tunnel)
 */
class CourseNotifier
{
    public function toStudents(Course $course, string $kind, string $title, string $body, string $url): void
    {
        if ($course->status !== 'published') {
            return;
        }

        Notification::send($course->activeStudents(), new CourseActivity($kind, $title, $body, $url));
    }

    public function examPublished(CourseItem $item): void
    {
        $course = $item->course;
        $exam = $item->exam;
        if (! $course || ! $exam) {
            return;
        }

        $title = $exam->form?->title ?? $exam->title;
        $this->toStudents($course, 'exam', "ข้อสอบใหม่: {$title}", $course->title, route('student.courses.show', $course, false));
    }
}
