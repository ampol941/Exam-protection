<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            // คำตอบอัตนัยยาวเกิน 255 ตัวอักษรได้
            $table->text('question_answer')->nullable()->change();

            // ผลการตรวจโดยครู (null = ยังไม่ได้ตรวจ ใช้ผลตรวจอัตโนมัติ)
            $table->decimal('awarded_points', 8, 2)->nullable();
            $table->text('feedback')->nullable();
            $table->foreignId('graded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('graded_at')->nullable();
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            // รองรับคะแนนทศนิยม (คะแนนบางส่วน / ข้อละ 0.5 คะแนน)
            $table->decimal('score', 8, 2)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('graded_by');
            $table->dropColumn(['awarded_points', 'feedback', 'graded_at']);
            $table->string('question_answer')->nullable()->change();
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unsignedInteger('score')->nullable()->change();
        });
    }
};
