<?php

namespace App\Enums;

enum QuestionType: string
{
    case CHOICE = 'choice';
    case ANSWER = 'answer';

    public function label(): string
    {
        return match ($this) {
            self::CHOICE => 'ตัวเลือก',
            self::ANSWER => 'ข้อเขียน',
        };
    }

}
