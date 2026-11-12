<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * บัญชีนักเรียน: นักเรียนสมัครเองและเลือกชั้น ครูมอบข้อสอบให้ชั้น
     */
    public function up(): void
    {
        Schema::create('classrooms', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
        });

        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->string('student_number', 20)->unique();
            $table->string('first_name');
            $table->string('last_name');
            // ลบชั้นที่ยังมีนักเรียนไม่ได้ ต้องย้ายนักเรียนก่อน
            $table->foreignId('classroom_id')->constrained()->restrictOnDelete();
            $table->string('password');
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('classroom_form', function (Blueprint $table) {
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('form_id')->constrained()->cascadeOnDelete();
            $table->primary(['classroom_id', 'form_id']);
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            // ลบบัญชีนักเรียนแล้ว ผลสอบเดิมยังอยู่
            $table->foreignId('student_id')->nullable()->after('exam_session_id')->constrained()->nullOnDelete();
            $table->unique(['exam_session_id', 'student_id'], 'exam_participants_session_student_unique');
        });
    }

    public function down(): void
    {
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropUnique('exam_participants_session_student_unique');
            $table->dropConstrainedForeignId('student_id');
        });

        Schema::dropIfExists('classroom_form');
        Schema::dropIfExists('students');
        Schema::dropIfExists('classrooms');
    }
};
