<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            // สลับลำดับข้อ / สลับลำดับตัวเลือก แยกตามผู้เข้าสอบ (ค่าเริ่มต้นเปิดไว้ เหมือนพฤติกรรมเดิม)
            $table->boolean('shuffle_questions')->default(true)->after('description');
            $table->boolean('shuffle_choices')->default(true)->after('shuffle_questions');
        });
    }

    public function down(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->dropColumn(['shuffle_questions', 'shuffle_choices']);
        });
    }
};
