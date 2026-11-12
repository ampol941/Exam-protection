<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * ชั้นเรียนมีห้อง (เช่น 3/1) ชื่อเดียวกันมีได้หลายห้อง
     * เก็บห้องว่างเป็น '' ไม่ใช่ null เพราะ unique ไม่นับ null ว่าซ้ำกัน
     */
    public function up(): void
    {
        Schema::table('classrooms', function (Blueprint $table) {
            $table->string('room', 20)->default('')->after('name');
        });

        Schema::table('classrooms', function (Blueprint $table) {
            $table->dropUnique(['name']);
            $table->unique(['name', 'room']);
        });
    }

    public function down(): void
    {
        Schema::table('classrooms', function (Blueprint $table) {
            $table->dropUnique(['name', 'room']);
            $table->dropColumn('room');
            $table->unique('name');
        });
    }
};
