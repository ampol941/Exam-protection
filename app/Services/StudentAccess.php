<?php

namespace App\Services;

use App\Models\Course;
use App\Models\CourseItem;
use App\Models\ExamSession;
use App\Models\Student;
use Illuminate\Database\Eloquent\Builder;

/**
 * นักเรียนเข้าถึงข้อสอบได้สองทาง:
 * ครูมอบแบบทดสอบให้ชั้นของนักเรียน (classroom_form) หรือข้อสอบอยู่ในรายวิชาที่นักเรียนลงทะเบียน
 */
class StudentAccess
{
    /**
     * รายวิชาที่นักเรียนเห็น: ลงทะเบียนอยู่ และไม่ใช่ฉบับร่าง
     */
    public function courses(Student $student): Builder
    {
        return Course::query()
            ->visibleToStudents()
            ->whereHas('enrollments', fn ($q) => $q->where('student_id', $student->id)->where('status', 'active'));
    }

    public function canViewCourse(Student $student, Course $course): bool
    {
        return $course->isVisibleToStudents() && $course->hasActiveStudent($student);
    }

    public function exams(Student $student): Builder
    {
        $courseExamIds = CourseItem::query()
            ->where('itemable_type', CourseItem::EXAM)
            ->where('is_published', true)
            ->whereIn('course_id', $this->courses($student)->select('courses.id'))
            ->select('itemable_id');

        return ExamSession::query()->where(fn (Builder $q) => $q
            ->whereHas('form.classrooms', fn ($c) => $c->whereKey($student->classroom_id))
            ->orWhereIn('id', $courseExamIds));
    }

    public function canSitExam(Student $student, ExamSession $exam): bool
    {
        return $this->exams($student)->whereKey($exam->id)->exists();
    }
}
