<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * กันรหัสนักเรียนซ้ำในรอบสอบเดียวกัน และกันข้อสอบซ้ำเมื่อคำขอเข้ามาพร้อมกัน
     * ถ้า migration นี้ล้มเหลว แปลว่ามีข้อมูลซ้ำอยู่แล้ว ต้องตรวจและแก้ข้อมูลก่อน
     */
    public function up(): void
    {
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unique(['exam_session_id', 'number'], 'exam_participants_session_number_unique');
        });

        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->unique(['participant_id', 'question_id'], 'exam_participant_questions_unique');
        });
    }

    public function down(): void
    {
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropUnique('exam_participants_session_number_unique');
        });

        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->dropUnique('exam_participant_questions_unique');
        });
    }
};
