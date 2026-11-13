<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Student;
use Illuminate\Support\Facades\DB;

/**
 * ลงทะเบียนนักเรียนเข้ารายวิชาตามชั้นเรียน
 * เก็บเป็นแถวใน enrollments (ไม่คำนวณจากชั้นปัจจุบัน) เพื่อให้นักเรียนที่เลื่อนชั้นแล้วยังดูรายวิชาเก่าได้
 */
class CourseEnrollmentService
{
    /**
     * ตั้งชั้นเรียนของรายวิชา: ชั้นที่เพิ่มเข้ามาได้ลงทะเบียนทั้งห้อง ชั้นที่เอาออก ถอนเฉพาะคนที่ลงทะเบียนผ่านชั้นนั้น
     *
     * @param  array<int>  $classroomIds
     */
    public function syncClassrooms(Course $course, array $classroomIds): void
    {
        DB::transaction(function () use ($course, $classroomIds) {
            $changes = $course->classrooms()->sync($classroomIds);

            if ($changes['detached']) {
                $course->enrollments()
                    ->where('source', 'classroom')
                    ->whereIn('classroom_id', $changes['detached'])
                    ->delete();
            }

            $this->enrollClassrooms($course, $classroomIds);
        });
    }

    /**
     * @param  array<int>  $classroomIds
     */
    public function enrollClassrooms(Course $course, array $classroomIds): void
    {
        if (! $classroomIds) {
            return;
        }

        $now = now();
        Student::query()
            ->whereIn('classroom_id', $classroomIds)
            ->select(['id', 'classroom_id'])
            ->chunkById(500, function ($students) use ($course, $now) {
                DB::table('enrollments')->insertOrIgnore($students->map(fn (Student $s) => [
                    'course_id' => $course->id,
                    'student_id' => $s->id,
                    'classroom_id' => $s->classroom_id,
                    'source' => 'classroom',
                    'status' => 'active',
                    'enrolled_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all());
            });
    }

    /**
     * นักเรียนสมัครใหม่หรือย้ายชั้น: เข้ารายวิชาที่ชั้นนี้เรียนอยู่ ยกเว้นรายวิชาที่จบภาคไปแล้ว
     */
    public function enrollIntoClassroomCourses(Student $student): void
    {
        if (! $student->classroom_id) {
            return;
        }

        $courseIds = Course::query()
            ->where('status', '!=', 'archived')
            ->whereHas('classrooms', fn ($q) => $q->whereKey($student->classroom_id))
            ->pluck('id');

        $now = now();
        DB::table('enrollments')->insertOrIgnore($courseIds->map(fn ($id) => [
            'course_id' => $id,
            'student_id' => $student->id,
            'classroom_id' => $student->classroom_id,
            'source' => 'classroom',
            'status' => 'active',
            'enrolled_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ])->all());
    }
}
