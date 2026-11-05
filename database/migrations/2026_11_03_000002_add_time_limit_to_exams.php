<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // เวลาทำข้อสอบ (นาที) นับจากเวลาที่ผู้เข้าสอบกดเริ่มสอบ
        Schema::table('forms', function (Blueprint $table) {
            $table->unsignedSmallInteger('time_limit_minutes')->default(60)->after('shuffle_choices');
        });

        // เวลาที่ครูเพิ่มให้ทั้งรอบสอบ
        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->unsignedSmallInteger('extra_minutes')->default(0);
        });

        // เวลาที่ครูเพิ่มให้รายคน (รวมกับของทั้งรอบแล้วต้องไม่เกิน 30 นาที)
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unsignedSmallInteger('extra_minutes')->default(0)->after('finished_at');
        });
    }

    public function down(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->dropColumn('time_limit_minutes');
        });
        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->dropColumn('extra_minutes');
        });
        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropColumn('extra_minutes');
        });
    }
};
