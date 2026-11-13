<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * เอาการเพิ่มเวลาทั้งห้องและรายคนออก ครูปรับเวลาสอบของแบบทดสอบแทน
     */
    public function up(): void
    {
        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->dropColumn('extra_minutes');
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->dropColumn('extra_minutes');
        });
    }

    public function down(): void
    {
        Schema::table('exam_sessions', function (Blueprint $table) {
            $table->unsignedSmallInteger('extra_minutes')->default(0);
        });

        Schema::table('exam_participants', function (Blueprint $table) {
            $table->unsignedSmallInteger('extra_minutes')->default(0)->after('finished_at');
        });
    }
};
