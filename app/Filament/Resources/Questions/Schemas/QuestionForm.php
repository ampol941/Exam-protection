<?php

namespace App\Filament\Resources\Questions\Schemas;

use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class QuestionForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                Select::make('form_id')
                    ->relationship('form', 'title')
                    ->required(),
                TextInput::make('question_text')
                    ->required(),
                TextInput::make('description')
                    ->default(null),
                Toggle::make('is_required')
                    ->required(),
                TextInput::make('point')
                    ->required()
                    ->numeric(),
                TextInput::make('order')
                    ->required()
                    ->numeric(),
                TextInput::make('question_type')
                    ->required(),
            ]);
    }
}
