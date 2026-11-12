<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * นักเรียนที่นำเข้าจากไฟล์ยังไม่มีรหัสผ่าน จะตั้งเองที่หน้าสมัคร (ยืนยันด้วยชื่อ-นามสกุล)
     */
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->string('password')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->string('password')->nullable(false)->change();
        });
    }
};
