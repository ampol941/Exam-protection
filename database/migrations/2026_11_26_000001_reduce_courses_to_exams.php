<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    /**
     * ระบบกลับมาเป็นเว็บสอบอย่างเดียว (2026-11-26)
     * รายวิชาเหลือแค่ "ข้อสอบของวิชา": เก็บภาคเรียน วิชา รายวิชา ชั้นเรียนของรายวิชา การลงทะเบียน และรายการข้อสอบ
     * เอาออก: หน่วยการเรียน บทเรียน ไฟล์แนบ งาน สมุดคะแนน เช็คชื่อ ประกาศ และกระดานถามตอบ
     * โค้ดเดิมอยู่ใน branch archive/elearning
     */
    public function up(): void
    {
        // ลูกก่อนแม่ เพราะ foreign key
        foreach ([
            'attendance_records', 'attendance_sessions',
            'announcements',
            'discussion_posts', 'discussion_threads',
            'grades', 'grade_items', 'course_grade_overrides',
            'assignment_submissions', 'assignments',
            'lesson_progress', 'lessons',
            'attachments',
        ] as $table) {
            Schema::dropIfExists($table);
        }

        DB::table('course_items')->where('itemable_type', '!=', 'exam')->delete();

        Schema::table('course_items', function (Blueprint $table) {
            $table->dropForeign(['course_section_id']);
            $table->dropColumn('course_section_id');
        });
        Schema::dropIfExists('course_sections');

        Schema::table('courses', fn (Blueprint $table) => $table->dropColumn('grades_released_at'));

        // แจ้งเตือนของส่วนที่เอาออก ลิงก์จะเปิดไม่ได้แล้ว
        if (Schema::hasTable('notifications')) {
            foreach (['lesson', 'assignment', 'grades', 'graded', 'returned', 'announcement', 'discussion'] as $kind) {
                DB::table('notifications')->where('data', 'like', '%"kind":"'.$kind.'"%')->delete();
            }
        }

        // ไฟล์บทเรียน งาน และงานที่ส่ง (ดิสก์ส่วนตัว)
        foreach (['lessons', 'assignments', 'submissions'] as $dir) {
            Storage::disk('local')->deleteDirectory($dir);
        }
    }

    /**
     * ย้อนไม่ได้: ข้อมูลที่ลบไปกู้คืนได้จาก backup เท่านั้น
     * ถ้าต้องการโครงสร้างเดิม ใช้ migration ใน branch archive/elearning
     */
    public function down(): void
    {
        Schema::create('course_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });
        Schema::table('courses', fn (Blueprint $table) => $table->timestamp('grades_released_at')->nullable());
    }
};
