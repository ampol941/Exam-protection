<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            // เวลาที่ผู้เข้าสอบเปลี่ยนคำตอบข้อนี้ล่าสุด (ใช้วิเคราะห์การลอก: ตอบเหมือนกันในเวลาไล่เลี่ยกัน)
            $table->timestamp('answered_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->dropColumn('answered_at');
        });
    }
};
