<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up()
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->index('participant_id');
            $table->index('question_id');
            $table->index('question_choice_id');
            $table->index('order');
        });
    }

    public function down()
    {
        Schema::table('exam_participant_questions', function (Blueprint $table) {
            $table->dropIndex(['participant_id']);
            $table->dropIndex(['question_id']);
            $table->dropIndex(['question_choice_id']);
            $table->dropIndex(['order']);
        });
    }

};
