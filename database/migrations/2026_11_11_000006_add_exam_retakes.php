<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * สอบแก้: นักเรียนหนึ่งคนมีได้หลายรอบในข้อสอบเดียว (attempt 1 = รอบแรก)
     * คะแนนสอบแก้ถูกจำกัดไม่เกินเกณฑ์ผ่าน (forms.pass_score) ดู ExamAttemptService
     */
    public function up(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->decimal('pass_score', 8, 2)->nullable()->after('allow_exam_review');
            $table->unsignedTinyInteger('max_retakes')->default(1)->after('pass_score');
        });

        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->timestamp('retake_opened_at')->nullable()->after('results_released_at');
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unsignedTinyInteger('attempt')->default(1)->after('student_id');
        });

        // สร้างดัชนีใหม่ก่อนลบอันเดิม: MySQL ใช้ดัชนีที่ขึ้นต้นด้วย exam_session_id ค้ำ foreign key อยู่
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unique(['exam_session_id', 'student_id', 'attempt'], 'exam_participants_session_student_attempt_unique');
            $table->unique(['exam_session_id', 'number', 'attempt'], 'exam_participants_session_number_attempt_unique');
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropUnique('exam_participants_session_student_unique');
            $table->dropUnique('exam_participants_session_number_unique');
        });
    }

    public function down(): void
    {
        // รอบสอบแก้ต้องถูกลบก่อน ไม่อย่างนั้นดัชนีเดิมจะสร้างไม่ได้
        \Illuminate\Support\Facades\DB::table('exam_participants')->where('attempt', '>', 1)->delete();

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unique(['exam_session_id', 'student_id'], 'exam_participants_session_student_unique');
            $table->unique(['exam_session_id', 'number'], 'exam_participants_session_number_unique');
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropUnique('exam_participants_session_student_attempt_unique');
            $table->dropUnique('exam_participants_session_number_attempt_unique');
            $table->dropColumn('attempt');
        });

        Schema::table('exam_sessions', fn (Blueprint $table) => $table->dropColumn('retake_opened_at'));
        Schema::table('forms', fn (Blueprint $table) => $table->dropColumn(['pass_score', 'max_retakes']));
    }
};
