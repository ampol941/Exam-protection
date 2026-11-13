<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * E-Learning เฟส 2: งานที่มอบหมาย การส่งงาน และสมุดคะแนน
     */
    public function up(): void
    {
        Schema::create('assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->longText('instructions')->nullable();
            $table->decimal('max_score', 8, 2);
            $table->timestamp('due_at')->nullable();
            $table->boolean('allow_late')->default(true);
            $table->timestamps();
        });

        Schema::create('assignment_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->longText('content')->nullable();
            // null = ครูให้คะแนนโดยนักเรียนยังไม่ได้ส่ง (เช่น ให้ 0 คนที่ไม่ส่ง)
            $table->timestamp('submitted_at')->nullable();
            $table->decimal('score', 8, 2)->nullable();
            $table->text('feedback')->nullable();
            $table->foreignId('graded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('graded_at')->nullable();
            $table->timestamps();
            $table->unique(['assignment_id', 'student_id']);
        });

        // คอลัมน์ในสมุดคะแนน: งานและข้อสอบสร้างให้อัตโนมัติ ครูเพิ่มช่องกรอกเองได้ (manual)
        Schema::create('grade_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->string('source_type', 20);
            $table->string('source_id', 36)->nullable();
            $table->string('title')->nullable();
            $table->string('category', 20)->default('collect');
            // คะแนนเต็มของช่องกรอกเอง งานและข้อสอบใช้คะแนนเต็มของต้นทาง
            $table->decimal('max_score', 8, 2)->nullable();
            // น้ำหนักในคะแนนรวมของรายวิชา
            $table->decimal('points', 6, 2)->default(0);
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
            $table->unique(['course_id', 'source_type', 'source_id']);
        });

        Schema::create('grades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grade_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->decimal('score', 8, 2);
            $table->foreignId('graded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['grade_item_id', 'student_id']);
        });

        // ผลการเรียนพิเศษที่ครูกำหนดแทนเกรดที่คำนวณ เช่น ขร. มส. มผ.
        Schema::create('course_grade_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('grade', 10);
            $table->timestamps();
            $table->unique(['course_id', 'student_id']);
        });

        Schema::table('courses', function (Blueprint $table) {
            $table->timestamp('grades_released_at')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('courses', fn (Blueprint $table) => $table->dropColumn('grades_released_at'));
        Schema::dropIfExists('course_grade_overrides');
        Schema::dropIfExists('grades');
        Schema::dropIfExists('grade_items');
        Schema::dropIfExists('assignment_submissions');
        Schema::dropIfExists('assignments');
    }
};
