<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            // แสดงคะแนนให้นักเรียนทันทีหลังส่ง (ถ้าปิด: แสดงหลังครูกดเผยแพร่ผลสอบ)
            $table->boolean('show_score_immediately')->default(true)->after('time_limit_minutes');
            // ให้นักเรียนดูเฉลยและข้อที่ตอบผิด (แสดงหลังครูกดเผยแพร่ผลสอบเท่านั้น)
            $table->boolean('allow_answer_review')->default(false)->after('show_score_immediately');
        });

        Schema::table('exam_sessions', function (Blueprint $table) {
            // เวลาที่ครูกดเผยแพร่ผลสอบ/เฉลย (null = ยังไม่เผยแพร่) เมื่อเผยแพร่แล้วจะไม่รับผู้เข้าสอบใหม่
            $table->timestamp('results_released_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->dropColumn(['show_score_immediately', 'allow_answer_review']);
        });
        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->dropColumn('results_released_at');
        });
    }
};
