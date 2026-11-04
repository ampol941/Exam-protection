<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ให้นักเรียนย้อนดูข้อสอบและคำตอบของตัวเองหลังส่ง (ไม่รวมเฉลย)
        Schema::table('forms', function (Blueprint $table) {
            $table->boolean('allow_exam_review')->default(true)->after('allow_answer_review');
        });
    }

    public function down(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->dropColumn('allow_exam_review');
        });
    }
};
