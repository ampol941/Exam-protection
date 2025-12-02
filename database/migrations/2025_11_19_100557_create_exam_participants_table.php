<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('exam_participants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('exam_session_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('number');
            $table->string('room');
            $table->uuid('token')->default(DB::raw('(UUID())'));
            $table->dateTime('started_at')->nullable();
            $table->dateTime('finished_at')->nullable();
            $table->enum('status', ['not_started', 'started', 'finished', 'banned', 'paused'])->default('not_started');
            $table->unsignedInteger('score')->nullable();
            $table->unsignedInteger('correct')->nullable();
            $table->unsignedInteger('wrong')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('exam_participants');
    }
};
